import type { Apartment, Lease, Owner, Payment, Tenant } from "@/types/rentdesk";

export const initialOwners: Owner[] = [
  { ownerId: 1, fullName: "Kemal Aydın", email: "kemal@rentdesk.test", phone: "+90 532 101 1101" },
  { ownerId: 2, fullName: "Nihal Demir", email: "nihal@rentdesk.test", phone: "+90 532 101 1102" },
  { ownerId: 3, fullName: "Sarp Kaya", email: "sarp@rentdesk.test", phone: "+90 532 101 1103" },
  { ownerId: 4, fullName: "Deniz Yılmaz", email: "deniz@rentdesk.test", phone: "+90 532 101 1104" },
  { ownerId: 5, fullName: "Ozan Arslan", email: "ozan@rentdesk.test", phone: "+90 532 101 1105" },
  { ownerId: 6, fullName: "İpek Çetin", email: "ipek@rentdesk.test", phone: "+90 532 101 1106" },
  { ownerId: 7, fullName: "Mert Şahin", email: "mert@rentdesk.test", phone: "+90 532 101 1107" },
  { ownerId: 8, fullName: "Bora Kurt", email: "bora@rentdesk.test", phone: "+90 532 101 1108" },
  { ownerId: 9, fullName: "Ece Koç", email: "ece@rentdesk.test", phone: "+90 532 101 1109" },
  { ownerId: 10, fullName: "Hakan Aksoy", email: "hakan@rentdesk.test", phone: "+90 532 101 1110" },
];

export const initialApartments: Apartment[] = [
  { apartmentId: 1, ownerId: 1, buildingName: "Moda Terrace", unitCode: "MD-101", district: "Kadıköy", floor: 2, rooms: 3, areaSqm: 105, monthlyRent: 38000, status: "OCCUPIED" },
  { apartmentId: 2, ownerId: 1, buildingName: "Moda Terrace", unitCode: "MD-204", district: "Kadıköy", floor: 4, rooms: 2, areaSqm: 82, monthlyRent: 29500, status: "AVAILABLE" },
  { apartmentId: 3, ownerId: 2, buildingName: "Akaretler Block", unitCode: "AK-03", district: "Beşiktaş", floor: 1, rooms: 2, areaSqm: 78, monthlyRent: 44000, status: "OCCUPIED" },
  { apartmentId: 4, ownerId: 3, buildingName: "Ihlamur Court", unitCode: "IH-12", district: "Beşiktaş", floor: 5, rooms: 4, areaSqm: 140, monthlyRent: 62000, status: "AVAILABLE" },
  { apartmentId: 5, ownerId: 4, buildingName: "Nişantaşı House", unitCode: "NS-07", district: "Şişli", floor: 3, rooms: 3, areaSqm: 118, monthlyRent: 51000, status: "OCCUPIED" },
  { apartmentId: 6, ownerId: 5, buildingName: "Bomonti Loft", unitCode: "BM-09", district: "Şişli", floor: 8, rooms: 1, areaSqm: 58, monthlyRent: 26500, status: "OCCUPIED" },
  { apartmentId: 7, ownerId: 6, buildingName: "Çengelköy Pine", unitCode: "CK-02", district: "Üsküdar", floor: 1, rooms: 3, areaSqm: 110, monthlyRent: 32000, status: "OCCUPIED" },
  { apartmentId: 8, ownerId: 7, buildingName: "Kuzguncuk Row", unitCode: "KZ-05", district: "Üsküdar", floor: 2, rooms: 2, areaSqm: 74, monthlyRent: 27000, status: "MAINTENANCE" },
  { apartmentId: 9, ownerId: 8, buildingName: "Cihangir Studio", unitCode: "CH-14", district: "Beyoğlu", floor: 4, rooms: 2, areaSqm: 70, monthlyRent: 35500, status: "OCCUPIED" },
  { apartmentId: 10, ownerId: 9, buildingName: "Suadiye Park", unitCode: "SD-08", district: "Kadıköy", floor: 6, rooms: 4, areaSqm: 150, monthlyRent: 54000, status: "OCCUPIED" },
  { apartmentId: 11, ownerId: 10, buildingName: "Tarabya Residence", unitCode: "TB-11", district: "Sarıyer", floor: 3, rooms: 3, areaSqm: 126, monthlyRent: 59000, status: "AVAILABLE" },
  { apartmentId: 12, ownerId: 2, buildingName: "Ataşehir Line", unitCode: "AT-22", district: "Ataşehir", floor: 10, rooms: 2, areaSqm: 88, monthlyRent: 31000, status: "OCCUPIED" },
];

export const initialTenants: Tenant[] = [
  { tenantId: 1, fullName: "Selin Karahan", email: "selin@mail.test", phone: "+90 541 200 1001", nationalIdMask: "••• ••• 4812" },
  { tenantId: 2, fullName: "Caner Özkan", email: "caner@mail.test", phone: "+90 541 200 1002", nationalIdMask: "••• ••• 9021" },
  { tenantId: 3, fullName: "Zeynep Erdem", email: "zeynep@mail.test", phone: "+90 541 200 1003", nationalIdMask: "••• ••• 3174" },
  { tenantId: 4, fullName: "Kaan Bulut", email: "kaan@mail.test", phone: "+90 541 200 1004", nationalIdMask: "••• ••• 6519" },
  { tenantId: 5, fullName: "Duru Yalçın", email: "duru@mail.test", phone: "+90 541 200 1005", nationalIdMask: "••• ••• 7740" },
  { tenantId: 6, fullName: "Emre Taş", email: "emre@mail.test", phone: "+90 541 200 1006", nationalIdMask: "••• ••• 1208" },
  { tenantId: 7, fullName: "Aslı Polat", email: "asli@mail.test", phone: "+90 541 200 1007", nationalIdMask: "••• ••• 5523" },
  { tenantId: 8, fullName: "Tuna Gür", email: "tuna@mail.test", phone: "+90 541 200 1008", nationalIdMask: "••• ••• 8405" },
  { tenantId: 9, fullName: "Melis Uçar", email: "melis@mail.test", phone: "+90 541 200 1009", nationalIdMask: "••• ••• 2399" },
  { tenantId: 10, fullName: "Arda Doğan", email: "arda@mail.test", phone: "+90 541 200 1010", nationalIdMask: "••• ••• 6188" },
];

export const initialLeases: Lease[] = [
  { leaseId: 1, leaseCode: "RD-2026-0001", apartmentId: 1, tenantId: 1, startDate: "2026-01-01", endDate: "2026-12-31", monthlyRent: 38000, depositAmount: 76000, isActive: true },
  { leaseId: 2, leaseCode: "RD-2026-0002", apartmentId: 3, tenantId: 2, startDate: "2026-02-01", endDate: "2027-01-31", monthlyRent: 44000, depositAmount: 88000, isActive: true },
  { leaseId: 3, leaseCode: "RD-2026-0003", apartmentId: 5, tenantId: 3, startDate: "2026-03-01", endDate: "2027-02-28", monthlyRent: 51000, depositAmount: 102000, isActive: true },
  { leaseId: 4, leaseCode: "RD-2026-0004", apartmentId: 6, tenantId: 4, startDate: "2026-03-15", endDate: "2027-03-14", monthlyRent: 26500, depositAmount: 53000, isActive: true },
  { leaseId: 5, leaseCode: "RD-2026-0005", apartmentId: 7, tenantId: 5, startDate: "2026-04-01", endDate: "2027-03-31", monthlyRent: 32000, depositAmount: 64000, isActive: true },
  { leaseId: 6, leaseCode: "RD-2026-0006", apartmentId: 9, tenantId: 6, startDate: "2026-05-01", endDate: "2027-04-30", monthlyRent: 35500, depositAmount: 71000, isActive: true },
  { leaseId: 7, leaseCode: "RD-2026-0007", apartmentId: 10, tenantId: 7, startDate: "2026-05-15", endDate: "2027-05-14", monthlyRent: 54000, depositAmount: 108000, isActive: true },
  { leaseId: 8, leaseCode: "RD-2026-0008", apartmentId: 12, tenantId: 8, startDate: "2026-06-01", endDate: "2027-05-31", monthlyRent: 31000, depositAmount: 62000, isActive: true },
  { leaseId: 9, leaseCode: "RD-2025-0009", apartmentId: 2, tenantId: 9, startDate: "2025-01-01", endDate: "2025-12-31", monthlyRent: 24000, depositAmount: 48000, isActive: false },
  { leaseId: 10, leaseCode: "RD-2025-0010", apartmentId: 4, tenantId: 10, startDate: "2025-02-01", endDate: "2026-01-31", monthlyRent: 52000, depositAmount: 104000, isActive: false },
  { leaseId: 11, leaseCode: "RD-2025-0011", apartmentId: 8, tenantId: 9, startDate: "2025-06-01", endDate: "2026-05-31", monthlyRent: 22500, depositAmount: 45000, isActive: false },
  { leaseId: 12, leaseCode: "RD-2025-0012", apartmentId: 11, tenantId: 10, startDate: "2025-07-01", endDate: "2026-06-30", monthlyRent: 49500, depositAmount: 99000, isActive: false },
];

export const initialPayments: Payment[] = [
  { paymentId: 1, leaseId: 1, dueDate: "2026-11-01", paidDate: "2026-10-30", amount: 38000, status: "PAID" },
  { paymentId: 2, leaseId: 1, dueDate: "2026-12-01", paidDate: "2026-12-01", amount: 38000, status: "PAID" },
  { paymentId: 3, leaseId: 2, dueDate: "2026-11-01", paidDate: null, amount: 44000, status: "OVERDUE" },
  { paymentId: 4, leaseId: 2, dueDate: "2026-12-01", paidDate: null, amount: 44000, status: "OVERDUE" },
  { paymentId: 5, leaseId: 3, dueDate: "2026-12-01", paidDate: "2026-12-02", amount: 51000, status: "PAID" },
  { paymentId: 6, leaseId: 4, dueDate: "2026-12-01", paidDate: null, amount: 26500, status: "OVERDUE" },
  { paymentId: 7, leaseId: 5, dueDate: "2026-12-01", paidDate: "2026-12-01", amount: 32000, status: "PAID" },
  { paymentId: 8, leaseId: 6, dueDate: "2026-12-01", paidDate: null, amount: 35500, status: "PENDING" },
  { paymentId: 9, leaseId: 7, dueDate: "2026-12-01", paidDate: "2026-12-01", amount: 54000, status: "PAID" },
  { paymentId: 10, leaseId: 8, dueDate: "2026-11-01", paidDate: null, amount: 31000, status: "OVERDUE" },
  { paymentId: 11, leaseId: 8, dueDate: "2026-12-01", paidDate: null, amount: 31000, status: "PENDING" },
  { paymentId: 12, leaseId: 3, dueDate: "2026-11-01", paidDate: "2026-11-01", amount: 51000, status: "PAID" },
  { paymentId: 13, leaseId: 5, dueDate: "2026-11-01", paidDate: "2026-11-02", amount: 32000, status: "PAID" },
  { paymentId: 14, leaseId: 7, dueDate: "2026-11-01", paidDate: "2026-11-01", amount: 54000, status: "PAID" },
];