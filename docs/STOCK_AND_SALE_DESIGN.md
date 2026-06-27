# Stock, Purchase & Sale Design – Vehicle, Warehouse, Direct Trade

## Use Cases (Real-World)

### Purchase flows
| Case | Description | Destination | Stock impact |
|------|-------------|-------------|--------------|
| **P1. Vehicle – unload to warehouse** | Truck arrives with scrap → we unload to warehouse | `warehouse` | +warehouse stock |
| **P2. Vehicle – keep on truck** | Truck arrives, we keep stock on vehicle (sell later truck-wise) | `vehicle` | +vehicle stock (per truck) |
| **P3. Direct sale (no offload)** | Truck arrives, we sell immediately without unloading | `direct_sale` | No inventory (handled in same trade) |
| **P4. Direct trade (purchase → sale same vehicle)** | Buy from supplier, sell to customer, same truck at same time | `direct_sale` | No inventory; purchase + sale linked |

### Sale flows
| Case | Description | Source | Stock impact |
|------|-------------|--------|--------------|
| **S1. Truck-wise** | Sell from specific vehicle(s); stock on truck | `vehicle` | −vehicle stock (per truck) |
| **S2. Weight-wise (warehouse)** | Sell from warehouse; item + weight | `warehouse` | −warehouse stock |
| **S3. Direct trade** | Sell same truck at time of purchase | `vehicle` (same as purchase) | No inventory (trade) |

### Other
| Case | Description |
|------|-------------|
| **T1. Unload truck → warehouse** | Transfer: vehicle stock −, warehouse stock +. **Stock module:** "Offload to warehouse" per truck row → `stock_offloads` + warehouse lots. Truck disappears from vehicle-wise; items show under warehouse (Main). |
| **From–To** | Purchase: from supplier, to warehouse/vehicle. Sale: from warehouse/vehicle, to customer. |

---

## Stock Model (No Contradictions)

### Locations
- **Vehicle:** Identified by `vehicle_number`. Stock = purchases (destination=vehicle, that truck) − sales (source=vehicle, that truck) − **offloads** (that truck).
- **Warehouse:** Identified by `warehouse_name` (e.g. "Main"). Stock = `inventory_lots` (warehouse). Includes offloaded qty when user uses "Offload to warehouse" in Stock.
- **Aggregate:** `scrap_items.weight` = sum of all location stocks for that item. Used for UI totals and backward compatibility.

### Rules
1. **Single source of truth:** Every stock change is a location-specific add or deduct (purchase destination, sale source, or transfer).
2. **Truck-wise sale:** Source = vehicle. Deduct only from that vehicle. Validate vehicle stock ≥ sale quantity.
3. **Weight-wise sale:** Source = warehouse. Deduct only from that warehouse. Validate warehouse stock ≥ quantity.
4. **Direct trade:** Purchase destination = `direct_sale`, sale source = vehicle (for paperwork) but **no stock add/deduct**. Both linked in `trades`.
5. **Unload to warehouse:** Decrease vehicle lot, increase warehouse lot (same item, same quantity).

---

## Data Model

### Existing (keep)
- `purchases`, `purchase_vehicles` (vehicle_number, weight, vehicle_rent per truck)
- `sales`, `sales_vehicles`
- `scrap_items` (weight = aggregate)
- `trades` (purchase_id, sale_id)

### New / Extended

**`purchases`**
- `destination` ∈ {`vehicle` | `warehouse` | `direct_sale`}. Default `vehicle` if trucks else `warehouse`.
- `warehouse_name` (when destination = warehouse).

**`sales`**
- `source` ∈ {`vehicle` | `warehouse`}. Default `vehicle` if trucks else `warehouse`.
- `warehouse_name` (when source = warehouse).

**`inventory_lots`** (new)
- `item_id`, `location_type` ∈ {`vehicle`|`warehouse`}, `location_key` (vehicle_number or warehouse name), `quantity`, timestamps.
- Used for exact per-location balances and validation.

**`stock_offloads`** (new)
- `vehicle_number`, `item_id`, `item_name`, `quantity`, `warehouse_name`, `offload_date`. Records truck → warehouse transfers.
- On offload: insert rows, then `adjustLot` (warehouse, +qty). Vehicle stock subtracts offloads when deriving.

### Derivation (without lots)
If we avoid `inventory_lots` initially:
- **Vehicle stock:** `purchase_vehicles` (per item via purchase) − `sales_vehicles` (per item via sale), only when purchase `destination` = vehicle and sale `source` = vehicle.
- **Warehouse stock:** Sum(purchase quantity where destination=warehouse, same item+warehouse) − Sum(sale quantity where source=warehouse, same item+warehouse).

---

## Implementation Phases

### Phase 1 – Schema & backend
1. Add `destination`, `warehouse_name` to `purchases`.
2. Add `source`, `warehouse_name` to `sales`.
3. Create `inventory_lots`; backfill from current `purchase_vehicles` / `scrap_items` (e.g. default warehouse "Main").
4. `addPurchase`: update lots by destination (vehicle trucks vs warehouse); `direct_sale` → no lot update.
5. `addSale`: validate lot balance, deduct from vehicle or warehouse lot; update `scrap_items.weight` = sum(lots).
6. `addTrade`: purchase with `destination=direct_sale`, sale with `source=vehicle` (vehicles for docs only); **no lot updates**.

### Phase 2 – UI
1. **Purchases:** Destination selector (Vehicle / Warehouse / Direct sale), warehouse name when warehouse.
2. **POS:** Truck-wise vs weight-wise = source vehicle vs warehouse; truck/warehouse selector; validate against lot stock.
3. **Direct Trade:** Vehicles-only flow; pass destination/source so backend skips stock.
4. **Stock:** By vehicle, by warehouse, aggregate from lots.

### Phase 3 – Transfers
1. "Unload vehicle → warehouse": reduce vehicle lot, increase warehouse lot.

---

## From–To Summary

| Flow | From | To |
|------|------|----|
| Purchase (warehouse) | Supplier | Warehouse |
| Purchase (vehicle) | Supplier | Vehicle(s) |
| Purchase (direct sale) | Supplier | (immediate sale, no stock) |
| Sale (truck-wise) | Vehicle | Customer |
| Sale (weight-wise) | Warehouse | Customer |
| Direct trade | Supplier | Customer (same vehicle, no stock) |
| Unload | Vehicle | Warehouse |

---

## Validation Rules

1. **Truck-wise sale:** For each (item, vehicle): vehicle lot balance ≥ sale quantity. No warehouse deduction.
2. **Weight-wise sale:** For each (item, warehouse): warehouse lot balance ≥ sale quantity. No vehicle deduction.
3. **Purchase (vehicle):** Sum(truck weights) = purchase quantity; each truck weight &gt; 0.
4. **Purchase (warehouse):** `warehouse_name` required; quantity &gt; 0.
5. **Direct trade:** Same item optionally; purchase + sale in one trade; no lot updates.

This keeps vehicle-wise, weight-wise, and direct-trade flows consistent with stock and avoids contradictions.
