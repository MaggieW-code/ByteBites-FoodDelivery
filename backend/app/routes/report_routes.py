from fastapi import APIRouter, Depends

from backend.app.dependencies.auth import auth_responses, require_role
from backend.app.dependencies.reports import ReportServiceDependency
from backend.app.models.report_model import OrderReports

router = APIRouter(
    prefix="/reports",
    tags=["reports"],
    dependencies=[Depends(require_role("admin"))],
    responses=auth_responses("admin"),
)


@router.get(
    "",
    response_model=OrderReports,
    summary="Get order reports",
    description=(
        "Requires the administrator role. Returns total and delivered order counts and revenue for each restaurant, "
        "including restaurants with no orders. Item rankings count units in non-cancelled orders. Only delivered "
        "orders contribute revenue. Ties sort by restaurant and item ID. Amounts in different currencies are separate."
    ),
)
def get_reports(service: ReportServiceDependency) -> OrderReports:
    return service.get_reports()
