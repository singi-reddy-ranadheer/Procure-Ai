from dataclasses import dataclass
from typing import Protocol


@dataclass
class VendorOrganization:
    id: str
    legal_name: str
    trade_name: str
    pan: str
    gstin: str
    udyam: str
    enterprise_type: str
    location: str
    updated_at: str


class VendorRepository(Protocol):
    def get_vendor_organization(self, organization_id: str) -> VendorOrganization | None: ...
    def upsert_vendor_organization(self, organization: VendorOrganization) -> VendorOrganization: ...
