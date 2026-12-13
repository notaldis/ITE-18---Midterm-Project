const randomInt = (min, max) =>
  Math.floor(Math.random() * (max - min + 1)) + min

function shuffled(items) {
  const result = [...items]
  for (let index = result.length - 1; index > 0; index -= 1) {
    const swapIndex = randomInt(0, index)
    ;[result[index], result[swapIndex]] = [result[swapIndex], result[index]]
  }
  return result
}

function dateDaysAgo(days) {
  const date = new Date()
  date.setHours(12, 0, 0, 0)
  date.setDate(date.getDate() - days)
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, "0")
  const day = String(date.getDate()).padStart(2, "0")
  return `${year}-${month}-${day}`
}

export function createMockRecords() {
  const people = shuffled([
    ["Mara", "Santos"],
    ["Noel", "Reyes"],
    ["Elena", "Cruz"],
    ["Luis", "Mendoza"],
    ["Carlo", "Bautista"],
    ["Tessa", "Navarro"],
    ["Rafael", "Garcia"],
    ["Ina", "Villanueva"],
  ])
  const employeeRoles = [3, 2, 1, 2, 3, 1, 2, 1]

  const roles = [
    { Role_ID: 1, RoleType: "Equipment Operator" },
    { Role_ID: 2, RoleType: "Maintenance Technician" },
    { Role_ID: 3, RoleType: "Shift Supervisor" },
  ]

  const employees = people.map(([FirstName, LastName], index) => {
    const Employee_ID = index + 1
    return {
      Employee_ID,
      FirstName,
      LastName,
      Role_ID: employeeRoles[index],
      ContactNumber: `+63 900 000 ${String(1000 + Employee_ID)}`,
      Email: `${FirstName.toLowerCase()}.${LastName.toLowerCase()}${Employee_ID}@mineops.example`,
    }
  })

  const supervisors = employees.filter((employee) => employee.Role_ID === 3)
  const locations = [
    { Location_ID: 1, LocationName: "North Pit", Type: "Mining Site" },
    { Location_ID: 2, LocationName: "East Processing Plant", Type: "Work Area" },
    { Location_ID: 3, LocationName: "Central Service Yard", Type: "Warehouse" },
    { Location_ID: 4, LocationName: "South Ridge", Type: "Mining Site" },
  ].map((location, index) => ({
    ...location,
    Supervisor_ID: supervisors[index % supervisors.length].Employee_ID,
  }))

  const records = {
    statuses: [
      { Status_ID: 1, StatusName: "Operational" },
      { Status_ID: 2, StatusName: "Under Maintenance" },
      { Status_ID: 3, StatusName: "Decommissioned" },
    ],
    brands: [
      { Brand_ID: 1, BrandName: "Caterpillar", Model: "D6T" },
      { Brand_ID: 2, BrandName: "Komatsu", Model: "PC210" },
      { Brand_ID: 3, BrandName: "Sandvik", Model: "DD422i" },
      { Brand_ID: 4, BrandName: "Volvo", Model: "A40G" },
    ],
    roles,
    priorities: [
      { Priority_ID: 1, PriorityLevel: "Critical" },
      { Priority_ID: 2, PriorityLevel: "High" },
      { Priority_ID: 3, PriorityLevel: "Normal" },
      { Priority_ID: 4, PriorityLevel: "Low" },
    ],
    employees,
    locations,
    suppliers: [
      {
        Supplier_ID: 1,
        SupplierName: "Rockline Industrial Supply",
        Phone: "+63 900 000 2001",
        Email: "orders@rockline.example.invalid",
        Address: "Baguio City, Benguet",
      },
      {
        Supplier_ID: 2,
        SupplierName: "Northstar Mining Parts",
        Phone: "+63 900 000 2002",
        Email: "service@northstar.example.invalid",
        Address: "Cagayan de Oro, Misamis Oriental",
      },
      {
        Supplier_ID: 3,
        SupplierName: "Pacific Heavy Equipment",
        Phone: "+63 900 000 2003",
        Email: "sales@pacific.example.invalid",
        Address: "Cebu City, Cebu",
      },
      {
        Supplier_ID: 4,
        SupplierName: "Frontier Drilling Systems",
        Phone: "+63 900 000 2004",
        Email: "parts@frontier.example.invalid",
        Address: "Davao City, Davao del Sur",
      },
    ],
    equipment: [],
    inventory: [],
    workorders: [],
    workorderparts: [],
  }

  const equipmentTemplates = [
    [1, "Earthmoving", 1, 1],
    [2, "Excavation", 1, 1],
    [3, "Drilling", 2, 2],
    [4, "Haulage", 1, 2],
    [1, "Support", 1, 3],
    [4, "Haulage", 1, 4],
    [2, "Excavation", 3, 4],
    [3, "Drilling", 1, 1],
  ]
  records.equipment = equipmentTemplates.map(
    ([Brand_ID, Category, Status_ID, Location_ID], index) => ({
      Equipment_ID: index + 1,
      Brand_ID,
      SerialNumber: `MOP-${String(Brand_ID).padStart(2, "0")}-${randomInt(1200, 9899)}`,
      Category,
      Status_ID,
      PurchaseDate: dateDaysAgo(randomInt(240, 1800)),
      Location_ID,
    }),
  )

  const inventoryTemplates = [
    ["Hydraulic filter element", "Filter", 6, 8, 1850, 1],
    ["Rotary drill bit 89 mm", "Drilling", 12, 4, 24600, 4],
    ["Heavy-duty engine oil 20 L", "Lubricants", 9, 6, 4350, 3],
    ["Track shoe assembly", "Undercarriage", 2, 3, 18200, 2],
    ["Hydraulic hose 1.5 m", "Hydraulics", 4, 5, 3280, 1],
    ["Brake pad set", "Braking", 18, 8, 6750, 3],
    ["Manganese cutting edge", "Ground engaging", 11, 5, 9100, 2],
  ]
  records.inventory = inventoryTemplates.map(
    ([ItemName, Category, stock, ReorderLevel, UnitCost, Supplier_ID], index) => ({
      Item_ID: index + 1,
      ItemName,
      Stock_Keeping_Unit: `MOP-${String(index + 1).padStart(3, "0")}`,
      Category,
      QuantityInStock:
        index === 0 || index === 4
          ? Math.max(1, stock - randomInt(1, 3))
          : stock + randomInt(-2, 7),
      ReorderLevel,
      UnitCost,
      Supplier_ID,
      Warehouse_ID: 3,
    }),
  )

  const workOrderTemplates = [
    [3, 2, "Inspect hydraulic pressure and replace worn drill seals.", 1, "In Progress"],
    [4, 4, "Replace rear brake pads and verify stopping distance.", 2, "Open"],
    [1, 2, "Complete 500-hour engine service and fluid checks.", 3, "Resolved"],
    [6, 5, "Inspect haul-truck suspension after uneven loading.", 2, "Open"],
    [2, 7, "Investigate boom-cylinder drift during operation.", 3, "On Hold"],
    [5, 6, "Replace damaged work lights and test electrical circuit.", 4, "Resolved"],
    [8, 4, "Re-torque drill-head mount and inspect coupling.", 2, "In Progress"],
    [7, 2, "Document isolation and salvage plan for retired excavator.", 3, "On Hold"],
  ]
  records.workorders = workOrderTemplates.map(
    ([Equipment_ID, Assigned_Employee_ID, IssueDescription, Priority_ID, Status], index) => {
      const age = randomInt(2, 28)
      const daysToResolve = Status === "Resolved" ? randomInt(1, age) : 0
      return {
        WorkOrder_ID: index + 1,
        Equipment_ID,
        Assigned_Employee_ID,
        IssueDescription,
        Priority_ID,
        Status,
        CreatedAt: dateDaysAgo(age),
        ResolvedAt: Status === "Resolved" ? dateDaysAgo(daysToResolve) : "",
      }
    },
  )

  records.workorderparts = [
    { WorkOrder_ID: 1, Item_ID: 1, QuantityUsed: 2 },
    { WorkOrder_ID: 1, Item_ID: 2, QuantityUsed: 1 },
    { WorkOrder_ID: 2, Item_ID: 6, QuantityUsed: 1 },
    { WorkOrder_ID: 3, Item_ID: 3, QuantityUsed: 2 },
    { WorkOrder_ID: 4, Item_ID: 5, QuantityUsed: 1 },
    { WorkOrder_ID: 5, Item_ID: 1, QuantityUsed: 1 },
    { WorkOrder_ID: 6, Item_ID: 6, QuantityUsed: 2 },
    { WorkOrder_ID: 7, Item_ID: 2, QuantityUsed: 1 },
    { WorkOrder_ID: 8, Item_ID: 7, QuantityUsed: 2 },
  ]

  return records
}
