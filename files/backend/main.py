import os
from contextlib import asynccontextmanager
from datetime import datetime

import psycopg
from psycopg.rows import dict_row
from fastapi import FastAPI, HTTPException
from pydantic import BaseModel, Field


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

    yield


app = FastAPI(
    title="Marketplace API",
    lifespan=lifespan,
)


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
