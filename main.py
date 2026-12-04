from fastapi import FastAPI
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware

from backend.app.routes.accounts.auth_routes import router as auth_router
from backend.app.routes.accounts.customer_routes import router as customer_router
from backend.app.routes.cart_routes import handle_cart_service_error
from backend.app.routes.cart_routes import router as cart_router
from backend.app.routes.checkout_routes import router as checkout_router
from backend.app.routes.delivery_routes import router as delivery_router
from backend.app.routes.health import router as health_router
from backend.app.routes.menu_routes import router as menu_router
from backend.app.routes.order_routes import router as order_router
from backend.app.routes.report_routes import router as report_router
from backend.app.routes.restaurant_routes import router as restaurant_router
from backend.app.services.cart_service import CartServiceError
from backend.app.validation_errors import request_validation_error_handler

app = FastAPI(title="Food Delivery API", version="0.1.0")

# 422 responses that stay valid JSON even for inputs like 1e999
app.add_exception_handler(RequestValidationError, request_validation_error_handler)

# Add CORS permisions
# https://fastapi.tiangolo.com/tutorial/cors/#use-corsmiddleware
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:1234",
        "http://127.0.0.1:1234",
    ],
    allow_credentials=False,
    allow_methods=["GET", "POST", "PATCH", "DELETE"],
    allow_headers=["Content-Type", "Authorization"],
)

app.include_router(health_router)
app.include_router(restaurant_router)
app.include_router(menu_router)
app.include_router(auth_router)
app.include_router(customer_router)
app.include_router(cart_router)
app.include_router(order_router)
app.include_router(checkout_router)
app.include_router(delivery_router)
app.include_router(report_router)
app.add_exception_handler(CartServiceError, handle_cart_service_error)
