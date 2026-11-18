from datetime import datetime
from typing import Optional
from pydantic import BaseModel, ConfigDict


class StorePublicOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    name: str
    slug: str
    phone: str
    address: Optional[str] = None
    created_at: datetime
