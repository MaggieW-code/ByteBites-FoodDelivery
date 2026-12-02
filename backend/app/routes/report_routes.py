from typing import Annotated

from fastapi import APIRouter, Depends

from backend.app.dependencies.auth import require_role
from backend.app.dependencies.orders import get_report_service
from backend.app.models.report_model import OrderReports
from backend.app.services.report_service import ReportService

router = APIRouter(prefix="/reports", tags=["reports"], dependencies=[Depends(require_role("reporting"))])


@router.get(
    "",
    response_model=OrderReports,
    summary="Get order reports",
    description=(
        "Requires the reporting role. Returns delivered revenue by restaurant, item quantities from "
        "non-cancelled orders, and counts for every order status. Items rank by quantity descending, "
        "then restaurant ID and item ID ascending. Empty stores return empty lists and zero counts."
    ),
    responses={
        401: {"description": "Missing, invalid, or expired bearer token"},
        403: {"description": "Requires an active reporting account"},
    },
)
def get_reports(service: Annotated[ReportService, Depends(get_report_service)]) -> OrderReports:
    return service.get_reports()
