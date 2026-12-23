from pydantic import BaseModel


class CategoryIn(BaseModel):
    name: str
    parent_id: int | None = None


class CategoryRename(BaseModel):
    name: str


class CategoryOut(BaseModel):
    id: int
    name: str
    parent_id: int | None = None


class ChildNode(BaseModel):
    id: int
    name: str
    product_count: int


class CategoryNode(ChildNode):
    children: list[ChildNode]
