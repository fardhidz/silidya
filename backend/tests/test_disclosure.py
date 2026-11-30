from app.disclosure import Cell, apply_cell_rule, check_query_shape

def test_small_count_is_suppressed():
    assert apply_cell_rule(Cell(3, "normal", True), 5).value is None

def test_large_count_kept():
    assert apply_cell_rule(Cell(50, "normal", True), 5).value == 50

def test_non_count_not_suppressed():
    assert apply_cell_rule(Cell(2.1, "normal", False), 5).value == 2.1

def test_prior_suppressed_stays_suppressed():
    assert apply_cell_rule(Cell(999, "suppressed", False), 5).status == "suppressed"

def test_query_shape_guard():
    assert check_query_shape(1, 1, 4) is not None
    assert check_query_shape(1, 1, 1) is None
