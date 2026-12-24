"""Erzeugt src/core/shm/layout.json (Byte-Offsets) und test/fixture.bin aus der
MIT-lizenzierten ctypes-Abbildung pyLMUSharedMemory (vendor/)."""
import ctypes, json, os, sys
root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, root)
from vendor import lmu_data as L

TYPES = {ctypes.c_double: "f64", ctypes.c_float: "f32", ctypes.c_int: "i32", ctypes.c_uint: "u32",
         ctypes.c_short: "i16", ctypes.c_ushort: "u16", ctypes.c_byte: "i8", ctypes.c_ubyte: "u8",
         ctypes.c_bool: "bool", ctypes.c_ulonglong: "u64", ctypes.c_char: "i8"}

def describe(t):
    if issubclass(t, ctypes.Structure):
        return {"k": "struct", "name": t.__name__}
    if issubclass(t, ctypes.Array):
        if t._type_ is ctypes.c_char:
            return {"k": "str", "len": t._length_}
        return {"k": "arr", "len": t._length_, "size": ctypes.sizeof(t._type_), "of": describe(t._type_)}
    return {"k": TYPES[t]}

structs = {}
def walk(s):
    if s.__name__ in structs: return
    fields = {}
    for name, t in s._fields_:
        fields[name] = [getattr(s, name).offset, describe(t)]
        b = t
        while issubclass(b, ctypes.Array): b = b._type_
        if issubclass(b, ctypes.Structure): walk(b)
    structs[s.__name__] = {"size": ctypes.sizeof(s), "fields": fields}
walk(L.LMUObjectOut)
out = os.path.join(root, "src/core/shm/layout.json")
os.makedirs(os.path.dirname(out), exist_ok=True)
json.dump(structs, open(out, "w"), separators=(",", ":"))

# Testpuffer mit bekannten Werten
d = L.LMUObjectOut()
d.generic.gameVersion = 1300
i = d.scoring.scoringInfo
i.mTrackName = b"Testkurs"; i.mSession = 10; i.mCurrentET = 600.5; i.mEndET = 3600; i.mLapDist = 5000
i.mNumVehicles = 2; i.mGamePhase = 5; i.mAmbientTemp = 21.5; i.mTrackTemp = 30.25; i.mMaxLaps = 2147483647
for n, (name, place, dist) in enumerate([(b"Gegner", 1, 1500.0), (b"Fahrer", 2, 1250.0)]):
    v = d.scoring.vehScoringInfo[n]
    v.mID = n + 3; v.mDriverName = name; v.mVehicleName = b"Auto %d" % n; v.mVehicleClass = b"GT3"
    v.mPlace = place; v.mLapDist = dist; v.mTotalLaps = 4; v.mIsPlayer = n == 1
    v.mLastLapTime = 101.5 + n; v.mBestLapTime = 100.5 + n; v.mEstimatedLapTime = 100.0; v.mTimeIntoLap = dist / 50
    v.mPos.x = 10.0 * n; v.mPos.z = -5.0
d.telemetry.activeVehicles = 2; d.telemetry.playerVehicleIdx = 1; d.telemetry.playerHasVehicle = True
t = d.telemetry.telemInfo[1]
t.mID = 4; t.mVehicleName = b"Auto 1"; t.mTrackName = b"Testkurs"; t.mVehicleModel = b"Modell X"
t.mLapNumber = 5; t.mGear = 4; t.mEngineRPM = 7200; t.mEngineMaxRPM = 8500
t.mLocalVel.z = -50.0; t.mFuel = 42.5; t.mFuelCapacity = 100; t.mVirtualEnergy = 0.55
t.mUnfilteredThrottle = 0.75; t.mUnfilteredBrake = 0.0; t.mUnfilteredSteering = -0.25
t.mRearBrakeBias = 0.46; t.mElapsedTime = 600.5; t.mLapStartET = 575.5
for w in range(4):
    t.mWheels[w].mPressure = 170 + w; t.mWheels[w].mWear = 0.9 - w * 0.01
    for k in range(3): t.mWheels[w].mTemperature[k] = 353.15
open(os.path.join(root, "test/fixture.bin"), "wb").write(bytes(d))
print("sizeof", ctypes.sizeof(d), {k: v["size"] for k, v in structs.items()})
