import sys
from pathlib import Path

import pytest

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import completion_time_v2 as m  # noqa: E402

W = "2026-12-15T14:00:00+07:00"
S = "Cuci Setrika Kiloan"


def est(items, waktu=W):
    return m.estimate_completion(items, waktu)


def one(name, qty, waktu=W):
    return est([{"service_name": name, "quantity": qty}], waktu)


def test_model_loaded():
    assert m.is_available(), m.LOAD_ERROR


# ---------- penolakan ----------
@pytest.mark.parametrize("waktu", ["2026-12-15T21:00:00+07:00", "2026-12-15T05:00:00+07:00"])
def test_tolak_di_luar_jam_operasional(waktu):
    with pytest.raises(ValueError, match="jam operasional"):
        one("Bed Cover", 1, waktu)


def test_tolak_waktu_tanpa_zona():
    with pytest.raises(ValueError, match="zona waktu"):
        one("Bed Cover", 1, "2026-12-15T14:00:00")


def test_tolak_waktu_kosong_atau_rusak():
    with pytest.raises(ValueError):
        one("Bed Cover", 1, "")
    with pytest.raises(ValueError):
        one("Bed Cover", 1, "bukan-tanggal")


def test_tolak_layanan_tidak_dikenal():
    with pytest.raises(ValueError, match="belum tersedia"):
        one("Dry Clean", 1)


def test_tolak_quantity_tidak_masuk_akal():
    with pytest.raises(ValueError, match="tidak masuk akal"):
        one(S, 3000)


@pytest.mark.parametrize("qty", [0, -1])
def test_tolak_quantity_nol_atau_negatif(qty):
    with pytest.raises(ValueError, match="lebih dari 0"):
        one(S, qty)


def test_tolak_daftar_kosong():
    with pytest.raises(ValueError, match="Minimal satu layanan"):
        est([])


# ---------- konsistensi ----------
def test_format_z_dan_offset_sama():
    a = one("Bed Cover", 1, "2026-12-15T14:00:00+07:00")
    b = one("Bed Cover", 1, "2026-12-15T07:00:00Z")
    assert a["predicted_hours"] == b["predicted_hours"]


def test_gordyn_satu_buah_diterima():
    r = one("Gordyn", 1)
    assert r["predicted_hours"] is not None and not r["out_of_range"]


# ---------- pemetaan ----------
def test_pemetaan_express():
    a = one("Laundry Express", 2)
    b = one("Express Cuci Setrika (24 Jam)", 2)
    assert a["predicted_hours"] == b["predicted_hours"]
    assert any("diperlakukan sebagai" in n for n in a["notes"])


def test_pemetaan_reguler():
    a = one("Laundry Reguler", 4)
    b = one(S, 4)
    assert a["predicted_hours"] == b["predicted_hours"]


# ---------- kapasitas ----------
def test_kapasitas_satu_batch_sama():
    assert one(S, 1)["predicted_hours"] == one(S, 10)["predicted_hours"]


def test_kapasitas_batch_kedua_tambah_jam():
    selisih = one(S, 11)["predicted_hours"] - one(S, 10)["predicted_hours"]
    assert selisih == pytest.approx(m.CAPACITY_RULE["extra_hours_per_batch"], abs=0.11)


def test_layanan_satuan_tidak_kena_kapasitas():
    r = one("Bed Cover", 3)
    assert r["items"][0]["capacity_extra_hours"] == 0


# ---------- di atas batas data ----------
def test_di_atas_batas_data_tanpa_angka():
    hi = m.META["supported_quantity"][S]["max"]
    r = one(S, hi + 1)
    assert r["out_of_range"] is True
    assert r["predicted_hours"] is None and r["range_80_hours"] is None
    assert r["warnings"]


def test_tepat_di_batas_data_masih_ada_angka():
    hi = m.META["supported_quantity"][S]["max"]
    r = one(S, hi)
    assert r["out_of_range"] is False and r["predicted_hours"] is not None


# ---------- multi-layanan ----------
def test_multi_layanan_ikut_item_terlama():
    a = one("Cuci Sepatu", 2)
    b = one(S, 3)
    gabung = est([
        {"service_name": "Cuci Sepatu", "quantity": 2},
        {"service_name": S, "quantity": 3},
    ])
    assert gabung["predicted_hours"] == max(a["predicted_hours"], b["predicted_hours"])
    assert gabung["validated_by_data"] is False
    assert gabung["basis"] == "aturan_operasional_layanan_terlama"


def test_multi_layanan_satu_item_di_atas_batas_tanpa_angka():
    r = est([
        {"service_name": S, "quantity": 2},
        {"service_name": "Gordyn", "quantity": m.META["supported_quantity"]["Gordyn"]["max"] + 1},
    ])
    assert r["out_of_range"] is True and r["predicted_hours"] is None
