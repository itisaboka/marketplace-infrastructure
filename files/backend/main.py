import os
from time import perf_counter
from contextlib import asynccontextmanager
from datetime import datetime
from auth import create_auth_tables, router as auth_router

import psycopg
from psycopg.rows import dict_row
from fastapi import FastAPI, HTTPException, Request
from fastapi.responses import Response
from pydantic import BaseModel, Field


from prometheus_client import (
    CONTENT_TYPE_LATEST,
    Counter,
    Histogram,
    generate_latest,
)

def get_connection():
    return psycopg.connect(
        host=os.getenv("POSTGRES_HOST", "postgres"),
        port=os.getenv("POSTGRES_PORT", "5432"),
        dbname=os.getenv("POSTGRES_DB", "marketplace"),
        user=os.getenv("POSTGRES_USER", "marketplace"),
        password=os.environ["POSTGRES_PASSWORD"],
        connect_timeout=3,
        row_factory=dict_row,
    )


@asynccontextmanager
async def lifespan(app: FastAPI):
    with get_connection() as connection:
        connection.execute(
            """
            CREATE TABLE IF NOT EXISTS listings (
                id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
                title VARCHAR(200) NOT NULL,
                description TEXT NOT NULL DEFAULT '',
                price BIGINT NOT NULL CHECK (price >= 0),
                category VARCHAR(100) NOT NULL,
                city VARCHAR(100) NOT NULL,
                created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
            )
            """
        )
        create_auth_tables()
    yield


app = FastAPI(
    title="Marketplace API",
    lifespan=lifespan,
)

app.include_router(auth_router)
HTTP_REQUESTS = Counter(
    "marketplace_http_requests_total",
    "Total number of HTTP requests",
    ["method", "route", "status_code"],
)

HTTP_REQUEST_DURATION = Histogram(
    "marketplace_http_request_duration_seconds",
    "HTTP request duration in seconds",
    ["method", "route"],
)


@app.middleware("http")
async def collect_http_metrics(request: Request, call_next):
    started_at = perf_counter()
    response = await call_next(request)

    route = request.scope.get("route")
    route_path = getattr(route, "path", "unmatched")

    HTTP_REQUESTS.labels(
        method=request.method,
        route=route_path,
        status_code=str(response.status_code),
    ).inc()

    HTTP_REQUEST_DURATION.labels(
        method=request.method,
        route=route_path,
    ).observe(perf_counter() - started_at)

    return response


class ListingCreate(BaseModel):
    title: str = Field(min_length=3, max_length=200)
    description: str = Field(default="", max_length=5000)
    price: int = Field(ge=0)
    category: str = Field(min_length=2, max_length=100)
    city: str = Field(min_length=2, max_length=100)


class Listing(ListingCreate):
    id: int
    created_at: datetime


@app.get("/")
def root():
    return {"message": "Marketplace API"}


@app.get("/health")
def health():
    try:
        with get_connection() as connection:
            connection.execute("SELECT 1")

        return {
            "status": "ok",
            "database": "connected",
        }
    except Exception:
        raise HTTPException(
            status_code=503,
            detail="Database unavailable",
        )

@app.get("/metrics", include_in_schema=False)
def metrics():
    return Response(
        content=generate_latest(),
        media_type=CONTENT_TYPE_LATEST,
    )


@app.post("/listings", response_model=Listing, status_code=201)
def create_listing(listing: ListingCreate):
    with get_connection() as connection:
        row = connection.execute(
            """
            INSERT INTO listings (
                title,
                description,
                price,
                category,
                city
            )
            VALUES (%s, %s, %s, %s, %s)
            RETURNING *
            """,
            (
                listing.title,
                listing.description,
                listing.price,
                listing.category,
                listing.city,
            ),
        ).fetchone()

    return row


@app.get("/listings", response_model=list[Listing])
def get_listings():
    with get_connection() as connection:
        rows = connection.execute(
            """
            SELECT *
            FROM listings
            ORDER BY created_at DESC
            """
        ).fetchall()

    return rows


@app.get("/listings/{listing_id}", response_model=Listing)
def get_listing(listing_id: int):
    with get_connection() as connection:
        row = connection.execute(
            "SELECT * FROM listings WHERE id = %s",
            (listing_id,),
        ).fetchone()

    if row is None:
        raise HTTPException(
            status_code=404,
            detail="Listing not found",
        )

    return row

