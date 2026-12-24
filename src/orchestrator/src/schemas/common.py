from typing import Annotated, Optional

from pydantic import AfterValidator, BaseModel, ConfigDict

from src.core.icons import check_icon

# A preset tile, e.g. "teal-star"
Icon = Annotated[Optional[str], AfterValidator(check_icon)]


class OrmModel(BaseModel):
    model_config = ConfigDict(from_attributes=True)
