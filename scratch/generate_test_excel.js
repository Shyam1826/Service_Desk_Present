const xlsx = require('xlsx');
const path = require('path');

const wb = xlsx.utils.book_new();
const data = [
    ["Unit/Location", "Department", "Application Name", "Ticket Type", "Category", "SubCategory", "SLA Basic (Mins)", "SLA Moderate (Mins)", "SLA Severe (Mins)"],
    ["Tokyo", "Research", "Quantum Simulator", "Incident Request", "Quantum Core Faults", "Laser Decoherence", 60, 30, 10],
    ["Tokyo", "Research", "Quantum Simulator", "Service Request", "Quantum Core Faults", "Helium Refill", 480, 240, 60],
    ["Paris", "Logistics", "Delivery Drone Hub", "Service Request", "Drone Hardware", "Propeller Swap", 120, 60, 15]
];
const ws = xlsx.utils.aoa_to_sheet(data);
xlsx.utils.book_append_sheet(wb, ws, "ClassificationsTemplate");

const outputPath = path.join(__dirname, 'test_bulk_data.xlsx');
xlsx.writeFile(wb, outputPath);
console.log(`Test Excel spreadsheet written to: ${outputPath}`);
