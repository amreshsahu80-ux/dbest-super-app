import sys, zipfile
with zipfile.ZipFile(sys.argv[1]) as bundle:
    names = bundle.namelist()
    dex = b"".join(bundle.read(n) for n in names if n.endswith(".dex"))
    for label in (b"Partner Hub", b"Partner Success Stories", b"Partner Offers & Updates"):
        if label not in dex:
            raise SystemExit("Missing native UI text: " + label.decode())
    for image in ("hub_store", "hub_ride", "hub_service", "spot_vendor", "spot_vaahak", "spot_service"):
        if not any(image in name and "/res/" in name for name in names):
            raise SystemExit("Missing bundled artwork: " + image)
print("Visual Hub text and artwork present in Partner bundle")
