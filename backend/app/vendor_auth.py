from dataclasses import dataclass

from fastapi import Depends, HTTPException, Request

from backend.app.config import Settings, get_settings


@dataclass(frozen=True)
class VendorPrincipal:
    subject: str
    organization_id: str
    role: str


DEV_VENDOR_PRINCIPAL = VendorPrincipal(
    subject="dev-vendor-user",
    organization_id="00000000-0000-0000-0000-000000000002",
    role="OWNER",
)


def get_vendor_principal(request: Request, settings: Settings = Depends(get_settings)) -> VendorPrincipal:
    """Resolve vendor identity without trusting tenant or role fields from JSON.

    The development principal is deliberately fixed and unavailable outside test/development.
    A production identity-provider adapter must replace this branch before enabling mutations.
    """
    if settings.app_env in {"test", "development"}:
        return DEV_VENDOR_PRINCIPAL
    raise HTTPException(401, "Vendor authentication is not configured")
