"""FastAPI application for the in-cluster telemetry agent."""

from __future__ import annotations

import asyncio
import logging
from contextlib import asynccontextmanager, suppress
from typing import Any, AsyncIterator

from fastapi import APIRouter, Depends, FastAPI, HTTPException, Request, Response

from ..schema import (
    CONSENT_PARAGRAPHS,
    ConsentBody,
    ConsentText,
)
from ..settings import AgentSettings
from .cluster import ClusterClient, ClusterUnavailable
from .collect import collect
from .sender import Sender
from .session import SessionValidator
from .state import State

LOG = logging.getLogger(__name__)


def create_app(
    settings: AgentSettings | None = None,
    *,
    state: State | None = None,
    sender: Sender | None = None,
    validator: SessionValidator | None = None,
    cluster: ClusterClient | None = None,
) -> FastAPI:
    settings = settings or AgentSettings.load()
    state = state or State(settings.data_dir)
    sender = sender or Sender(settings, state)
    validator = validator or SessionValidator(settings)
    cluster = cluster or ClusterClient(settings)

    @asynccontextmanager
    async def lifespan(app: FastAPI) -> AsyncIterator[None]:
        state.ensure_identity()
        wake = asyncio.Event()
        app.state.wake = wake
        task = asyncio.create_task(
            _heartbeat_loop(state, sender, wake),
            name="tangerine-telemetry-heartbeat",
        )
        try:
            yield
        finally:
            task.cancel()
            with suppress(asyncio.CancelledError):
                await task
            await sender.close()
            await validator.close()
            await cluster.close()
            state.close()

    app = FastAPI(
        title="Tangerine telemetry agent",
        version="1",
        docs_url=None,
        redoc_url=None,
        openapi_url=None,
        lifespan=lifespan,
    )
    app.state.settings = settings
    app.state.state = state
    app.state.sender = sender
    app.state.validator = validator
    app.state.cluster = cluster

    async def require_admin(request: Request) -> None:
        if not await request.app.state.validator.is_admin(request):
            raise HTTPException(status_code=403, detail="administrator access required")

    async def require_write(request: Request) -> None:
        if request.headers.get("x-tangerine-telemetry") != "1":
            raise HTTPException(status_code=403, detail="missing telemetry request header")
        origin = request.headers.get("origin")
        if (
            origin
            and settings.external_base_url
            and origin.rstrip("/") != settings.external_base_url.rstrip("/")
        ):
            raise HTTPException(status_code=403, detail="cross-origin request rejected")
        site = request.headers.get("sec-fetch-site")
        if site and site not in {"same-origin", "none"}:
            raise HTTPException(status_code=403, detail="cross-origin request rejected")

    router = APIRouter()

    @router.get("/healthz")
    async def healthz() -> dict[str, bool]:
        return {"ok": True}

    @router.get("/readyz")
    async def readyz() -> dict[str, bool]:
        try:
            state.ping()
        except Exception as exc:  # noqa: BLE001 - readiness reports any failure
            LOG.warning("telemetry state unavailable: %s", exc)
            raise HTTPException(status_code=503, detail="state unavailable") from exc
        return {"ok": True}

    @router.get("/status")
    async def status(request: Request, _: None = Depends(require_admin)) -> dict[str, Any]:
        return request.app.state.state.status(
            mode=settings.mode,
            environment=settings.environment,
            current_consent_version=settings.consent_version,
            privacy_url=settings.privacy_url,
        )

    @router.get("/pulp/services")
    async def pulp_services(
        request: Request, _: None = Depends(require_admin)
    ) -> dict[str, Any]:
        if not settings.services_enabled:
            raise HTTPException(
                status_code=503, detail="Pulp pod status is disabled by configuration"
            )
        try:
            return await request.app.state.cluster.services()
        except ClusterUnavailable as exc:
            raise HTTPException(status_code=503, detail=str(exc)) from exc

    @router.get("/consent")
    async def consent(
        request: Request, _: None = Depends(require_admin)
    ) -> ConsentText:
        payload = await collect(
            settings,
            request.app.state.state,
            client=request.app.state.sender.client,
            preview=True,
        )
        return ConsentText(
            version=settings.consent_version,
            title="Help improve Tangerine",
            paragraphs=list(CONSENT_PARAGRAPHS),
            privacy_url=settings.privacy_url,
            payload=payload.as_json(),
        )

    @router.post("/consent")
    async def set_consent(
        body: ConsentBody,
        request: Request,
        _: None = Depends(require_admin),
        __: None = Depends(require_write),
    ) -> dict[str, Any]:
        if body.version != settings.consent_version:
            raise HTTPException(
                status_code=409,
                detail="consent version is out of date; refresh and review the notice",
            )
        state = request.app.state.state
        state.set_consent(body.granted, body.version)
        if body.granted:
            request.app.state.wake.set()
        return state.status(
            mode=settings.mode,
            environment=settings.environment,
            current_consent_version=settings.consent_version,
            privacy_url=settings.privacy_url,
        )

    @router.post("/send-now")
    async def send_now(
        request: Request,
        _: None = Depends(require_admin),
        __: None = Depends(require_write),
    ) -> dict[str, Any]:
        return await request.app.state.sender.send_now()

    @router.delete("/data", status_code=204)
    async def delete_data(
        request: Request,
        _: None = Depends(require_admin),
        __: None = Depends(require_write),
    ) -> Response:
        result = await request.app.state.sender.delete_remote()
        if result.get("status") == "error":
            raise HTTPException(
                status_code=502,
                detail=result.get("detail") or "telemetry deletion failed",
            )
        return Response(status_code=204)

    app.include_router(router)
    app.include_router(router, prefix="/telemetry")
    return app


async def _heartbeat_loop(
    state: State, sender: Sender, wake: asyncio.Event
) -> None:
    await asyncio.sleep(5)
    while True:
        try:
            if state.consent == "granted" and state.seconds_until_next_send() <= 0:
                await sender.send()
        except Exception as exc:  # noqa: BLE001 - the loop must survive
            LOG.exception("telemetry heartbeat failed")
            state.set_error(str(exc))
        timeout = min(max(state.seconds_until_next_send(), 60), 3600)
        try:
            await asyncio.wait_for(wake.wait(), timeout=timeout)
        except asyncio.TimeoutError:
            pass
        wake.clear()
