// Owns shared employee, leave-case, and access-record state for every route.
// Loads demo/localStorage data, normalizes employee profiles, and persists updates in this browser.
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { initialRecords, SITE_LOCATION, SITE_PLANT, STORAGE_KEY } from "../data/initialRecords.js";

const RecordsContext = createContext(null);

function normalizeRecordLocation(module, record) {
  if (module === "employees") return { ...record, plant: SITE_PLANT, location: SITE_LOCATION };
  if (["fmla", "std", "ltd"].includes(module) && "workLocation" in record) {
    return { ...record, workLocation: SITE_LOCATION };
  }
  return record;
}

function completeEmployeeProfiles(records) {
  records.employees = records.employees.map((employee) => {
    // Backfill newly introduced employee fields from the sample schema without overwriting saved values.
    const defaults = initialRecords.employees.find((record) => record.id === employee.id);
    const merged = defaults ? { ...defaults, ...employee } : employee;
    if (merged.status === "On leave") merged.status = "LOA";
    if (!merged.lastUKGSyncDate) merged.lastUKGSyncDate = merged.lastUkGSyncDate || "";
    return normalizeRecordLocation("employees", merged);
  });
  ["fmla", "std", "ltd"].forEach((module) => {
    records[module] = records[module].map((record) => normalizeRecordLocation(module, record));
  });
  return records;
}

function readRecords() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (!saved) return completeEmployeeProfiles(structuredClone(initialRecords));
    const parsed = JSON.parse(saved);
    // Load each known collection independently so a partial/older save retains defaults for missing modules.
    const loaded = Object.fromEntries(
      Object.keys(initialRecords).map((key) => [
        key,
        Array.isArray(parsed[key]) ? parsed[key] : structuredClone(initialRecords[key]),
      ]),
    );
    loaded.accessRecords = Array.isArray(parsed.accessRecords)
      ? parsed.accessRecords
      : structuredClone(initialRecords.accessRecords);
    return completeEmployeeProfiles(loaded);
  } catch (error) {
    console.error("Saved HR records could not be loaded.", error);
    return completeEmployeeProfiles(structuredClone(initialRecords));
  }
}

export function RecordsProvider({ children }) {
  const [records, setRecords] = useState(readRecords);
  const [storageError, setStorageError] = useState("");

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(records));
      setStorageError("");
    } catch (error) {
      console.error("HR records could not be saved to browser storage.", error);
      setStorageError("Changes are available for this session but could not be saved to browser storage.");
    }
  }, [records]);

  const addRecord = useCallback((module, record) => {
    setRecords((current) => ({ ...current, [module]: [normalizeRecordLocation(module, record), ...current[module]] }));
  }, []);

  const updateRecord = useCallback((module, recordId, changes) => {
    setRecords((current) => ({
      ...current,
      [module]: current[module].map((record) => record.id === recordId
        ? normalizeRecordLocation(module, { ...record, ...changes })
        : record),
    }));
  }, []);

  const addAccessRecord = useCallback((record) => {
    setRecords((current) => ({ ...current, accessRecords: [record, ...current.accessRecords] }));
  }, []);

  const updateAccessRecord = useCallback((recordId, changes) => {
    setRecords((current) => ({
      ...current,
      accessRecords: current.accessRecords.map((record) => record.id === recordId ? { ...record, ...changes } : record),
    }));
  }, []);

  const importEmployees = useCallback((employees) => {
    setRecords((current) => {
      // Match IDs case-insensitively; merge imports over existing profiles so omitted columns keep their saved values.
      const byId = new Map(current.employees.map((employee) => [employee.id.toLowerCase(), employee]));
      employees.forEach((employee) => {
        const incoming = normalizeRecordLocation("employees", employee.status === "On leave" ? { ...employee, status: "LOA" } : employee);
        byId.set(incoming.id.toLowerCase(), { ...byId.get(incoming.id.toLowerCase()), ...incoming });
      });
      return { ...current, employees: [...byId.values()] };
    });
  }, []);

  const value = useMemo(() => ({ records, storageError, addRecord, updateRecord, addAccessRecord, updateAccessRecord, importEmployees }), [records, storageError, addRecord, updateRecord, addAccessRecord, updateAccessRecord, importEmployees]);
  return <RecordsContext.Provider value={value}>{children}</RecordsContext.Provider>;
}

export function useRecords() {
  const context = useContext(RecordsContext);
  if (!context) throw new Error("useRecords must be used inside RecordsProvider.");
  return context;
}
