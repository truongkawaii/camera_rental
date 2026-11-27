# Existing feature map

Source presence identifies implementation, not complete end-to-end acceptance. Admin pages are under frontend/src/pages; API mounts are in backend/app.js.

| Existing capability | Admin page or public component | Backend route(s) | Existing regression coverage |
| --- | --- | --- | --- |
| Login, users, roles, branches | Login, Users, Branches; AuthContext | auth, users, roles, branches | Indirect permission cases; no comprehensive auth suite |
| Inventory, images, maintenance, transfers | Equipment, EquipmentTransfers | equipment, images, maintenance, equipmentTransfers | No dedicated inventory suite |
| Rental cancellation requests, admin approval/rejection and audit | Rentals: cancellation modal/history and admin approval queue | rentals, rentalCancellations; rentalCancellationService | rentalCancellation (role/assignment checks), rentalCancellationIntegration (PostgreSQL/API and concurrency) |
| Rentals and handover, customers, blacklist | Rentals, Customers | rentals, customers, blacklist | rentalHandoverUpdate, rentalCommissionAccess |
| Availability calendar | Calendar | calendar, equipment | No dedicated browser suite |
| Dashboard and reporting | Dashboard, DashboardV1, Investors | dashboard, reports | No dedicated reporting suite |
| Commission, performance, payroll | CommissionConfigs, Performance, Payroll | commissionConfigs, performance, payroll; commissionService | commissionRate, payrollOverride |
| Costs and sales/collaborator operations | AdsCosts, MiscCosts, SaleTransfer, SaleAdminTransfers, CollaboratorHierarchy | adsCosts, miscCosts, saleTransfers, collaborators | costBranchAccess |
| Activity history | ActivityLog | activity | No dedicated suite |
| Photobooth operations, access and cash | Photobooth, PhotoboothOperations, PhotoboothCashShift, PhotoboothAccess | photobooth, photoboothFinance, photoboothAccess | photobooth, photoboothIntegration |
| Photobooth shift registration and attendance | PhotoboothSchedule, PhotoboothAttendance | photoboothSchedule, photoboothFinance | photoboothSchedule; integration flow |
| Public marketing and popular equipment | user-fontend/src/app/page.tsx and components/ProductSection.tsx | equipment (server fetch) | Typecheck/lint/build only; no browser tests |

Test names refer to files under backend/test with `.test.js` suffix. Route names refer to files under backend/routes with `.js` suffix. Some tests mock database responses; use the disposable integration command for real PostgreSQL evidence. See [verification](verification.md).
