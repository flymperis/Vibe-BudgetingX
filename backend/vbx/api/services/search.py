"""Accent- and case-insensitive substring matching for expense/income search."""

from __future__ import annotations

import unicodedata


def fold_search(text: str) -> str:
    """Lowercase and strip combining marks so Greek/Latin searches match
    regardless of accents or capitalisation (e.g. 'σουπερ' matches 'Σούπερ')."""
    decomposed = unicodedata.normalize("NFD", text)
    stripped = "".join(ch for ch in decomposed if unicodedata.category(ch) != "Mn")
    return stripped.casefold()


def row_matches_query(row, folded_query: str) -> bool:
    """Match a joined expense/income row against an already-folded query across
    notes, category name, account name, or formatted amount."""
    if not folded_query:
        return True
    haystack = " ".join(
        (
            str(row["notes"] or ""),
            str(row["category_name"] or ""),
            str(row["account_name"] or ""),
            f"{abs(float(row['amount'] or 0)):.2f}",
            f"{abs(float(row['amount'] or 0)):.2f}".replace(".", ","),
        )
    )
    return folded_query in fold_search(haystack)
