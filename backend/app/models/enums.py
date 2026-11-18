from enum import Enum


class UserRole(str, Enum):
    SELLER = "SELLER"
    ADMIN = "ADMIN"


class OrderStatus(str, Enum):
    MENUNGGU_KONFIRMASI = "MENUNGGU_KONFIRMASI"
    DIKONFIRMASI = "DIKONFIRMASI"
    DITOLAK = "DITOLAK"
    SELESAI = "SELESAI"


class EventType(str, Enum):
    VIEW = "VIEW"
    ADD_TO_CART = "ADD_TO_CART"


class PromoChannel(str, Enum):
    WHATSAPP_STATUS = "WHATSAPP_STATUS"
    INSTAGRAM_CAPTION = "INSTAGRAM_CAPTION"
