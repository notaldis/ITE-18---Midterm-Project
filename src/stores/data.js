import { defineStore } from "pinia";
import { modules } from "../data/schema";
import { createMockRecords } from "../data/mockData";
import {
  canDeleteRecords,
  canManageModule,
  getLocalRole,
  getLocalUser,
} from "../auth";

const STORAGE_KEY = "mineops-workspace-records";
const PHOTO_KEY = "mineops-profile-photo";

const emptyRecords = () =>
  Object.fromEntries(modules.map(({ key }) => [key, []]));

function replaceLegacySampleEmail(employee) {
  if (
    typeof employee?.Email !== "string" ||
    !employee.Email.toLowerCase().endsWith("@mineops.demo")
  ) {
    return employee;
  }
  return {
    ...employee,
    Email: employee.Email.replace(/@mineops\.demo$/i, "@mineops.example"),
  };
}

function readRecords() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (!saved) {
      return {
        records: emptyRecords(),
        deletedRecords: [],
        activityLog: [],
        demoDataLoaded: false,
        error: "",
      };
    }

    const parsed = JSON.parse(saved);
    if (
      !parsed ||
      typeof parsed !== "object" ||
      modules.some(({ key }) => !Array.isArray(parsed[key]))
    ) {
      throw new Error("Saved workspace data has an invalid format.");
    }

    const records = Object.fromEntries(
      modules.map(({ key }) => [key, parsed[key]]),
    );
    const employees = records.employees.map(replaceLegacySampleEmail);
    const deletedRecords = Array.isArray(parsed.deletedRecords)
      ? parsed.deletedRecords.map((entry) =>
          entry?.moduleKey === "employees" && entry.record
            ? { ...entry, record: replaceLegacySampleEmail(entry.record) }
            : entry,
        )
      : [];
    const legacyEmailFound =
      employees.some((employee, index) => employee !== records.employees[index]) ||
      deletedRecords.some((entry, index) => entry !== parsed.deletedRecords?.[index]);
    records.employees = employees;

    let error = "";
    if (legacyEmailFound) {
      try {
        localStorage.setItem(
          STORAGE_KEY,
          JSON.stringify({
            ...parsed,
            ...records,
            deletedRecords,
          }),
        );
      } catch (migrationError) {
        error =
          migrationError instanceof Error
            ? `Unable to update saved employee email addresses: ${migrationError.message}`
            : "Unable to update saved employee email addresses.";
      }
    }

    return {
      records,
      deletedRecords,
      activityLog: Array.isArray(parsed.activityLog) ? parsed.activityLog : [],
      demoDataLoaded: parsed.demoDataLoaded === true,
      error,
    };
  } catch (error) {
    return {
      records: emptyRecords(),
      deletedRecords: [],
      activityLog: [],
      demoDataLoaded: false,
      error:
        error instanceof Error
          ? error.message
          : "Unable to read saved workspace data.",
    };
  }
}

function saveRecords(records, deletedRecords, activityLog, demoDataLoaded) {
  try {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ ...records, deletedRecords, activityLog, demoDataLoaded }),
    );
  } catch (error) {
    throw new Error(
      error instanceof Error
        ? `Unable to save records on this device: ${error.message}`
        : "Unable to save records on this device.",
    );
  }
}

function readProfilePhoto() {
  try {
    return { photo: localStorage.getItem(PHOTO_KEY) || "", error: "" };
  } catch (error) {
    return {
      photo: "",
      error:
        error instanceof Error
          ? `Unable to read the profile photo on this device: ${error.message}`
          : "Unable to read the profile photo on this device.",
    };
  }
}

function logActivity(activityLog, action, entry, actor) {
  return [
    {
      id: `${Date.now()}-${Math.random().toString(36).slice(2)}`,
      action,
      recordName: entry.recordName,
      moduleKey: entry.moduleKey,
      occurredAt: new Date().toISOString(),
      actor,
    },
    ...activityLog,
  ];
}

function primaryFields(key) {
  return key === "workorderparts"
    ? ["WorkOrder_ID", "Item_ID"]
    : [modules.find((module) => module.key === key).fields[0][0]];
}

const foreignKeyTargets = {
  Brand_ID: "brands",
  Status_ID: "statuses",
  Location_ID: "locations",
  Supervisor_ID: "employees",
  Role_ID: "roles",
  Supplier_ID: "suppliers",
  Warehouse_ID: "locations",
  Equipment_ID: "equipment",
  Assigned_Employee_ID: "employees",
  Priority_ID: "priorities",
  Item_ID: "inventory",
  WorkOrder_ID: "workorders",
};

function nextId(key, records, deletedRecords) {
  const primaryField = primaryFields(key)[0];
  return (
    [...records[key], ...deletedRecords
      .filter((entry) => entry.moduleKey === key)
      .map((entry) => entry.record)]
      .reduce(
        (highest, row) => Math.max(highest, Number(row[primaryField]) || 0),
        0,
      ) + 1
  );
}

export const useDataStore = defineStore("data", {
  state: () => {
    const saved = readRecords();
    const savedPhoto = readProfilePhoto();
    let records = saved.records;
    let demoDataLoaded = saved.demoDataLoaded;
    let storageError = saved.error;
    const hasRecords = modules.some(({ key }) => records[key].length > 0);
    const hasHistory =
      saved.deletedRecords.length > 0 || saved.activityLog.length > 0;

    if (!hasRecords && !hasHistory && !demoDataLoaded && !storageError) {
      records = createMockRecords();
      demoDataLoaded = true;
      try {
        saveRecords(records, saved.deletedRecords, saved.activityLog, true);
      } catch (error) {
        storageError =
          error instanceof Error
            ? error.message
            : "Unable to save sample records on this device.";
      }
    }

    return {
      records,
      deletedRecords: saved.deletedRecords,
      activityLog: saved.activityLog,
      demoDataLoaded,
      profilePhoto: savedPhoto.photo,
      profileStorageError: savedPhoto.error,
      storageError,
      toast: "",
    };
  },
  getters: {
    canManage: () => getLocalRole() === "administrator",
    totalEquipment: (state) => state.records.equipment.length,
    operationalEquipment: (state) =>
      state.records.equipment.filter(
        (equipment) =>
          state.records.statuses.find(
            (status) =>
              status.Status_ID === Number(equipment.Status_ID),
          )?.StatusName === "Operational",
      ).length,
    lowStock: (state) =>
      state.records.inventory.filter(
        (item) =>
          Number(item.QuantityInStock) <= Number(item.ReorderLevel),
      ),
    openOrders: (state) =>
      state.records.workorders.filter(
        (workOrder) => workOrder.Status !== "Resolved",
      ),
  },
  actions: {
    add(key, row) {
      if (!canManageModule(key)) {
        throw new Error("This role cannot create records in this module.");
      }
      const record = { ...row };
      if (key !== "workorderparts") {
        record[primaryFields(key)[0]] = nextId(
          key,
          this.records,
          this.deletedRecords,
        );
      }
      const records = {
        ...this.records,
        [key]: [record, ...this.records[key]],
      };
      saveRecords(
        records,
        this.deletedRecords,
        this.activityLog,
        this.demoDataLoaded,
      );
      this.records = records;
      this.storageError = "";
      this.toast = "Record created successfully";
    },
    update(key, previousRow, row) {
      if (!canManageModule(key)) {
        throw new Error("This role cannot edit records in this module.");
      }
      const records = {
        ...this.records,
        [key]: this.records[key].map((record) =>
          record === previousRow ? { ...row } : record,
        ),
      };
      saveRecords(
        records,
        this.deletedRecords,
        this.activityLog,
        this.demoDataLoaded,
      );
      this.records = records;
      this.storageError = "";
      this.toast = "Record updated successfully";
    },
    remove(key, row) {
      if (!canDeleteRecords()) {
        throw new Error("Only the administrator role can archive records.");
      }
      const [primaryField] = primaryFields(key);
      const referencedBy = modules.find(({ key: otherKey }) =>
        otherKey !== key &&
        this.records[otherKey].some((candidate) =>
          Object.entries(foreignKeyTargets).some(
            ([field, target]) =>
              target === key &&
              Number(candidate[field]) === Number(row[primaryField]),
          ),
        ),
      );
      if (referencedBy) {
        throw new Error(
          `This record is still referenced by ${referencedBy.label.toLowerCase()} records. Update or remove those records first.`,
        );
      }

      const deletedEntry = {
        id: `${Date.now()}-${Math.random().toString(36).slice(2)}`,
        moduleKey: key,
        record: { ...row },
        recordName:
          row.ItemName ||
          row.SerialNumber ||
          row.WorkOrder_ID && `Work order #${row.WorkOrder_ID}` ||
          row.FirstName && `${row.FirstName} ${row.LastName || ""}`.trim() ||
          row.SupplierName ||
          row.BrandName ||
          row.LocationName ||
          row.StatusName ||
          row.RoleType ||
          row.PriorityLevel ||
          `${modules.find((module) => module.key === key).singular} #${row[primaryField]}`,
        deletedAt: new Date().toISOString(),
        deletedBy: getLocalUser() || "Local workspace user",
      };
      const deletedRecords = [deletedEntry, ...this.deletedRecords];
      const activityLog = logActivity(
        this.activityLog,
        "Moved to Recently Deleted",
        deletedEntry,
        deletedEntry.deletedBy,
      );
      const records = {
        ...this.records,
        [key]: this.records[key].filter((record) => record !== row),
      };
      saveRecords(records, deletedRecords, activityLog, this.demoDataLoaded);
      this.records = records;
      this.deletedRecords = deletedRecords;
      this.activityLog = activityLog;
      this.storageError = "";
      this.toast = "Record moved to Recently Deleted";
    },
    restoreDeleted(id) {
      if (!canDeleteRecords()) {
        throw new Error("Only the administrator role can restore records.");
      }
      const entry = this.deletedRecords.find((item) => item.id === id);
      if (!entry) throw new Error("This deleted record is no longer available.");

      const duplicate = this.records[entry.moduleKey].some(
        (record) =>
          primaryFields(entry.moduleKey).every(
            (field) =>
              String(record[field]) === String(entry.record[field]),
          ),
      );
      if (duplicate) {
        throw new Error(
          "A record with the same ID already exists. Update or remove it before restoring this record.",
        );
      }

      const missingReference = Object.entries(foreignKeyTargets).find(
        ([field, target]) =>
          target !== entry.moduleKey &&
          entry.record[field] != null &&
          !this.records[target].some(
            (record) =>
              String(record[primaryFields(target)[0]]) ===
              String(entry.record[field]),
          ),
      );
      if (missingReference) {
        const referencedModule = modules.find(
          (module) => module.key === missingReference[1],
        );
        throw new Error(
          `Restore the related ${referencedModule.singular.toLowerCase()} first.`,
        );
      }

      const records = {
        ...this.records,
        [entry.moduleKey]: [{ ...entry.record }, ...this.records[entry.moduleKey]],
      };
      const deletedRecords = this.deletedRecords.filter(
        (item) => item.id !== id,
      );
      const actor = getLocalUser() || "Local workspace user";
      const activityLog = logActivity(
        this.activityLog,
        "Restored from Recently Deleted",
        entry,
        actor,
      );
      saveRecords(records, deletedRecords, activityLog, this.demoDataLoaded);
      this.records = records;
      this.deletedRecords = deletedRecords;
      this.activityLog = activityLog;
      this.storageError = "";
      this.toast = "Record restored successfully";
    },
    permanentlyDelete(id) {
      if (!canDeleteRecords()) {
        throw new Error("Only the administrator role can permanently delete records.");
      }
      const entry = this.deletedRecords.find((item) => item.id === id);
      if (!entry) throw new Error("This deleted record is no longer available.");

      const deletedRecords = this.deletedRecords.filter(
        (item) => item.id !== id,
      );
      const actor = getLocalUser() || "Local workspace user";
      const activityLog = logActivity(
        this.activityLog,
        "Permanently deleted",
        entry,
        actor,
      );
      saveRecords(
        this.records,
        deletedRecords,
        activityLog,
        this.demoDataLoaded,
      );
      this.deletedRecords = deletedRecords;
      this.activityLog = activityLog;
      this.storageError = "";
      this.toast = "Record permanently deleted";
    },
    setProfilePhoto(photo) {
      try {
        if (photo) localStorage.setItem(PHOTO_KEY, photo);
        else localStorage.removeItem(PHOTO_KEY);
      } catch (error) {
        throw new Error(
          error instanceof Error
            ? `Unable to save profile photo on this device: ${error.message}`
            : "Unable to save profile photo on this device.",
        );
      }
      this.profilePhoto = photo || "";
      this.profileStorageError = "";
      this.toast = photo
        ? "Profile photo updated successfully"
        : "Profile photo removed";
    },
    clearToast() {
      this.toast = "";
    },
  },
});
