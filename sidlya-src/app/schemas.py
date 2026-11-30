from pydantic import BaseModel, Field

class StatQuery(BaseModel):
    dataset_code: str = Field(min_length=1, max_length=64)
    indicator_codes: list[str] = Field(min_length=1, max_length=10)
    periods: list[str] = Field(min_length=1, max_length=100)
    geography_codes: list[str] = Field(default_factory=list, max_length=1000)
    dimensions: dict[str, str] = Field(default_factory=dict, max_length=10)

class ErrorBody(BaseModel):
    code: str
    message: str
    request_id: str
    details: list = []

class AskRequest(BaseModel):
    question: str = Field(min_length=3, max_length=500)
