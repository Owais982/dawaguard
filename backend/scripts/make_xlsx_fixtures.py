"""Regenerates test/fixtures/*.xlsx (needs openpyxl). Sample data only - not real DRAP records."""
import datetime
import pathlib
import openpyxl

out = pathlib.Path(__file__).resolve().parent.parent / "test" / "fixtures"

wb = openpyxl.Workbook()
ws = wb.active
ws.title = "Registered"
ws.append(["Registration No", "Product Name", "Composition", "Strength", "Form", "Company"])
ws.append(["000201", "Xlsxodol", "Paracetamol", "500mg", "Tablet", "Testco Pharma (Pvt) Ltd"])  # text: zeros kept
ws.append([202, "Numbered", "Ibuprofen", "200mg", "Tablet", "Demo Labs"])                       # number: zeros lost
ws.append(["000203", "ڈیمو گولی", "Cetirizine", "10mg", "Tablet", "Demo Labs"])                  # Urdu brand
ws.append([None, None, None, None, None, None])                                                 # blank row
ws.append(["000204", "Spare & \"Quoted\" <Name>", "Omeprazole", "20mg", "Capsule", "Example Pharmaceuticals"])
wb.create_sheet("Notes").append(["This sheet must be ignored"])
wb.save(out / "medicines.sample.xlsx")

wb = openpyxl.Workbook()
ws = wb.active
ws.append(["Reg No", "Pack Size", "MRP", "Effective From"])
ws.append(["000201", "10's", 120.5, datetime.date(2026, 3, 5)])  # real Excel date cell (serial number)
wb.save(out / "prices.sample.xlsx")
print("written to", out)
