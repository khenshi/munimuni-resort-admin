'use client'

import { useState } from 'react'
import { PageHeader, Btn, Table, StatusBadge, Card, TabBar, SectionDivider, Modal, FormRow, Input, Select, ActionBtn, StatCard } from '@/components/ui'
import { PieChart, Pie, Cell, Tooltip, ResponsiveContainer, BarChart, Bar, XAxis, YAxis } from 'recharts'

const inventoryList = [
  { id: 'INV-0201', name: 'Bed Linens (King)', category: 'Housekeeping', unit: 'Set', qty: 12, minStock: 20, maxStock: 60, unitCost: '₱850', totalValue: '₱10,200', status: 'Low Stock' },
  { id: 'INV-0202', name: 'Mineral Water (Case)', category: 'F&B', unit: 'Case', qty: 8, minStock: 15, maxStock: 50, unitCost: '₱320', totalValue: '₱2,560', status: 'Low Stock' },
  { id: 'INV-0203', name: 'Shampoo Sachets', category: 'Toiletries', unit: 'Piece', qty: 45, minStock: 100, maxStock: 500, unitCost: '₱18', totalValue: '₱810', status: 'Low Stock' },
  { id: 'INV-0204', name: 'Chlorine Tablets', category: 'Pool Supplies', unit: 'Kg', qty: 3, minStock: 10, maxStock: 30, unitCost: '₱180', totalValue: '₱540', status: 'Low Stock' },
  { id: 'INV-0205', name: 'Toilet Paper', category: 'Toiletries', unit: 'Roll', qty: 240, minStock: 100, maxStock: 500, unitCost: '₱12', totalValue: '₱2,880', status: 'In Stock' },
  { id: 'INV-0206', name: 'Dish Soap (Commercial)', category: 'Kitchen Supplies', unit: 'Liter', qty: 18, minStock: 10, maxStock: 40, unitCost: '₱95', totalValue: '₱1,710', status: 'In Stock' },
  { id: 'INV-0207', name: 'Laundry Detergent', category: 'Cleaning Supplies', unit: 'Kg', qty: 0, minStock: 5, maxStock: 20, unitCost: '₱220', totalValue: '₱0', status: 'Out of Stock' },
  { id: 'INV-0208', name: 'Garbage Bags (Large)', category: 'Cleaning Supplies', unit: 'Pack', qty: 28, minStock: 10, maxStock: 50, unitCost: '₱65', totalValue: '₱1,820', status: 'In Stock' },
]

const recentActivity = [
  { item: 'Bed Linens (King)', activity: 'Stock Out', qty: 3, date: 'Aug 3, 2024', by: 'Rosa Dela Cruz' },
  { item: 'Mineral Water (Case)', activity: 'Stock In', qty: 10, date: 'Aug 2, 2024', by: 'Mark Aquino' },
  { item: 'Toilet Paper', activity: 'Stock In', qty: 120, date: 'Aug 1, 2024', by: 'Mark Aquino' },
  { item: 'Laundry Detergent', activity: 'Stock Out', qty: 2, date: 'Jul 31, 2024', by: 'Rosa Dela Cruz' },
]

const stockOverview = [
  { name: 'In Stock', value: 4, color: '#0a0a0a' },
  { name: 'Low Stock', value: 4, color: '#a3a3a3' },
  { name: 'Out of Stock', value: 1, color: '#b91c1c' },
]

const categoryChart = [
  { cat: 'Housekeeping', items: 12 },
  { cat: 'F&B', items: 8 },
  { cat: 'Toiletries', items: 15 },
  { cat: 'Pool', items: 5 },
  { cat: 'Kitchen', items: 7 },
  { cat: 'Cleaning', items: 10 },
]

export default function Inventory() {
  const [tab, setTab] = useState('Summary')
  const [showAddModal, setShowAddModal] = useState(false)
  const [showStockInModal, setShowStockInModal] = useState(false)
  const [showStockOutModal, setShowStockOutModal] = useState(false)

  return (
    <div>
      <PageHeader title="Stock levels" subtitle="Supplies, F&B, and restock alerts">
        <Btn variant="secondary" onClick={() => setShowStockOutModal(true)}>Stock Out</Btn>
        <Btn variant="secondary" onClick={() => setShowStockInModal(true)}>Stock In</Btn>
        <Btn onClick={() => setShowAddModal(true)}>+ Add Item</Btn>
      </PageHeader>

      <TabBar tabs={['Summary', 'Inventory', 'Stock Management', 'Alerts', 'Reports']} active={tab} onChange={setTab} />

      {tab === 'Summary' && (
        <>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: 14, marginBottom: 24 }}>
            <StatCard label="Total Items" value="58" sub="distinct items" />
            <StatCard label="Low Stock Items" value="4" sub="needs restocking" accent />
            <StatCard label="Out of Stock" value="1" sub="urgent" />
            <StatCard label="Items Under Reorder" value="6" sub="purchase orders" />
            <StatCard label="Inventory Value" value="₱142,800" sub="Total value" />
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 20, marginBottom: 20 }}>
            <Card title="Stock Overview">
              <div style={{ display: 'flex', alignItems: 'center', gap: 20 }}>
                <PieChart width={160} height={160}>
                  <Pie data={stockOverview} cx={75} cy={75} outerRadius={65} paddingAngle={3} dataKey="value">
                    {stockOverview.map((d, i) => <Cell key={i} fill={d.color} />)}
                  </Pie>
                  <Tooltip contentStyle={{ fontFamily: 'var(--font-body)', fontSize: 12, border: '1px solid #e5e5e5', borderRadius: 7 }} />
                </PieChart>
                <div style={{ flex: 1 }}>
                  {stockOverview.map(d => (
                    <div key={d.name} style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 10 }}>
                      <span style={{ width: 10, height: 10, borderRadius: 2, background: d.color, flexShrink: 0 }} />
                      <span style={{ flex: 1, fontSize: 13, color: '#3d3d3d' }}>{d.name}</span>
                      <span style={{ fontFamily: 'var(--font-mono)', fontWeight: 600, fontSize: 16 }}>{d.value}</span>
                    </div>
                  ))}
                </div>
              </div>
            </Card>

            <Card title="Inventory by Category">
              <ResponsiveContainer width="100%" height={180}>
                <BarChart data={categoryChart} margin={{ left: -10 }}>
                  <XAxis dataKey="cat" tick={{ fontSize: 9, fill: '#737373', fontFamily: 'var(--font-mono)' }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 10, fill: '#737373' }} axisLine={false} tickLine={false} />
                  <Tooltip contentStyle={{ fontFamily: 'var(--font-body)', fontSize: 12, border: '1px solid #e5e5e5', borderRadius: 7 }} />
                  <Bar dataKey="items" fill="#0a0a0a" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </Card>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 20 }}>
            <Card title="Low Stock Alert" action={<Btn size="sm" variant="ghost">View All →</Btn>}>
              <Table
                headers={['Item', 'Current', 'Min.', 'Status', 'Action']}
                rows={inventoryList.filter(i => i.status !== 'In Stock').map(i => [
                  i.name,
                  <span style={{ fontFamily: 'var(--font-mono)', color: '#b91c1c', fontWeight: 600 }}>{i.qty}</span>,
                  i.minStock.toString(),
                  <StatusBadge status={i.status} />,
                  <Btn size="sm" variant="secondary">Restock</Btn>
                ])}
              />
            </Card>
            <Card title="Recent Activity">
              <Table
                headers={['Item', 'Activity', 'Qty', 'Date', 'By']}
                rows={recentActivity.map(a => [
                  a.item,
                  <span style={{ fontFamily: 'var(--font-mono)', fontSize: 11, padding: '2px 8px', borderRadius: 4, background: a.activity === 'Stock In' ? '#f0f0f0' : '#fef2f2', color: a.activity === 'Stock In' ? '#171717' : '#b91c1c' }}>{a.activity}</span>,
                  a.qty.toString(), a.date, a.by
                ])}
              />
            </Card>
          </div>
        </>
      )}

      {tab === 'Inventory' && (
        <>
          <div style={{ display: 'flex', gap: 12, marginBottom: 20 }}>
            <Input placeholder="Search items..." style={{ maxWidth: 300 }} />
            <Select options={['All Categories', 'F&B', 'Cleaning Supplies', 'Toiletries', 'Office Supplies', 'Maintenance Supplies', 'Kitchen Supplies', 'Pool Supplies', 'Equipment Parts']} />
            <Select options={['All Statuses', 'In Stock', 'Low Stock', 'Out of Stock']} />
            <Btn onClick={() => setShowAddModal(true)}>+ Add Item</Btn>
          </div>
          <Card>
            <Table
              headers={['Item ID', 'Item Name', 'Category', 'Unit', 'Current Qty', 'Min Stock', 'Max Stock', 'Unit Cost', 'Total Value', 'Status', 'Actions']}
              rows={inventoryList.map(i => [
                <span style={{ fontFamily: 'var(--font-mono)', fontSize: 11 }}>{i.id}</span>,
                <span style={{ fontWeight: 500 }}>{i.name}</span>,
                i.category, i.unit,
                <span style={{ fontFamily: 'var(--font-mono)', fontWeight: 600, color: i.status === 'Out of Stock' ? '#b91c1c' : i.status === 'Low Stock' ? '#525252' : '#171717' }}>{i.qty}</span>,
                i.minStock.toString(), i.maxStock.toString(),
                i.unitCost, i.totalValue,
                <StatusBadge status={i.status} />,
                <div style={{ display: 'flex', gap: 6 }}>
                  <ActionBtn label="Edit" />
                  <ActionBtn label="Delete" color="#b91c1c" />
                </div>
              ])}
            />
          </Card>
        </>
      )}

      {tab === 'Stock Management' && (
        <>
          <div style={{ display: 'flex', gap: 12, marginBottom: 24 }}>
            <Btn onClick={() => setShowStockInModal(true)}>+ Stock In</Btn>
            <Btn variant="secondary" onClick={() => setShowStockOutModal(true)}>Stock Out</Btn>
            <Btn variant="secondary">Stock Adjustment</Btn>
          </div>

          <Card title="Stock Movement History">
            <Table
              headers={['Item', 'Activity', 'Quantity', 'Date', 'User', 'Notes']}
              rows={[
                ...recentActivity.map(a => [
                  a.item,
                  <span style={{ fontFamily: 'var(--font-mono)', fontSize: 11, padding: '2px 8px', borderRadius: 4, background: a.activity === 'Stock In' ? '#f0f0f0' : '#fef2f2', color: a.activity === 'Stock In' ? '#171717' : '#b91c1c' }}>{a.activity}</span>,
                  a.qty.toString(), a.date, a.by, '—'
                ]),
                ['Toilet Paper', <span style={{ fontFamily: 'var(--font-mono)', fontSize: 11, padding: '2px 8px', borderRadius: 4, background: '#e8f2f9', color: '#1470af' }}>Adjustment</span>, '+20', 'Jul 30, 2024', 'Admin', 'Quarterly count correction'],
              ]}
            />
          </Card>
        </>
      )}

      {tab === 'Alerts' && (
        <>
          <SectionDivider label="Low Stock Alerts" />
          <Card>
            <Table
              headers={['Item Name', 'Current Qty', 'Minimum Qty', 'Status', 'Action']}
              rows={inventoryList.filter(i => i.status === 'Low Stock' || i.status === 'Out of Stock').map(i => [
                <span style={{ fontWeight: 500 }}>{i.name}</span>,
                <span style={{ fontFamily: 'var(--font-mono)', color: '#b91c1c', fontWeight: 700 }}>{i.qty}</span>,
                i.minStock.toString(),
                <StatusBadge status={i.status} />,
                <Btn size="sm">Restock</Btn>
              ])}
            />
          </Card>
          <SectionDivider label="Out of Stock Items" />
          <Card>
            <Table
              headers={['Item Name', 'Last Available Date', 'Action']}
              rows={inventoryList.filter(i => i.status === 'Out of Stock').map(i => [
                <span style={{ fontWeight: 500 }}>{i.name}</span>,
                'Jul 31, 2024',
                <Btn size="sm">Create Purchase Order</Btn>
              ])}
            />
          </Card>
        </>
      )}

      {tab === 'Reports' && (
        <Card title="Inventory Reports">
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 20 }}>
            <div>
              <SectionDivider label="Inventory Summary" />
              <Table
                headers={['Metric', 'Value']}
                rows={[['Total Items', '58'], ['Total Inventory Value', '₱142,800'], ['Low Stock Items', '4'], ['Out of Stock Items', '1']]}
              />
              <div style={{ marginTop: 24 }}>
                <FormRow label="Export Format">
                  <div style={{ display: 'flex', gap: 10 }}>
                    {['PDF', 'Excel', 'CSV'].map(f => (
                      <label key={f} style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 13.5, cursor: 'pointer' }}>
                        <input type="radio" name="format" value={f} /> {f}
                      </label>
                    ))}
                  </div>
                </FormRow>
                <Btn>Generate Report</Btn>
              </div>
            </div>
            <div>
              <SectionDivider label="Consumption Report" />
              <Table
                headers={['Item', 'Used This Month']}
                rows={[
                  ['Bed Linens (King)', '18 sets'],
                  ['Shampoo Sachets', '455 pcs'],
                  ['Mineral Water', '42 cases'],
                  ['Toilet Paper', '260 rolls'],
                  ['Garbage Bags', '72 pcs'],
                ]}
              />
            </div>
          </div>
        </Card>
      )}

      {showAddModal && (
        <Modal title="Add New Item" onClose={() => setShowAddModal(false)}>
          <FormRow label="Item Name" required><Input placeholder="e.g. Bed Linens (King)" /></FormRow>
          <FormRow label="Category" required>
            <Select options={['Food & Beverages', 'Cleaning Supplies', 'Toiletries', 'Office Supplies', 'Maintenance Supplies', 'Kitchen Supplies', 'Pool Supplies', 'Equipment Parts', 'Others']} />
          </FormRow>
          <FormRow label="Description"><Input placeholder="Brief description" /></FormRow>
          <FormRow label="Unit" required><Input placeholder="e.g. Piece, Set, Kg, Liter" /></FormRow>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 12 }}>
            <FormRow label="Initial Quantity"><Input type="number" placeholder="0" /></FormRow>
            <FormRow label="Min. Stock Level"><Input type="number" placeholder="0" /></FormRow>
            <FormRow label="Max. Stock Level"><Input type="number" placeholder="0" /></FormRow>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            <FormRow label="Unit Cost"><Input placeholder="₱0.00" /></FormRow>
            <FormRow label="Supplier"><Input placeholder="Supplier name" /></FormRow>
          </div>
          <FormRow label="Storage Location"><Input placeholder="e.g. Stockroom B, Shelf 3" /></FormRow>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 8 }}>
            <Btn variant="secondary" onClick={() => setShowAddModal(false)}>Cancel</Btn>
            <Btn onClick={() => setShowAddModal(false)}>Save Item</Btn>
          </div>
        </Modal>
      )}

      {showStockInModal && (
        <Modal title="Stock In" onClose={() => setShowStockInModal(false)}>
          <FormRow label="Item" required><Select options={inventoryList.map(i => i.name)} placeholder="Select item" /></FormRow>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            <FormRow label="Quantity" required><Input type="number" placeholder="0" /></FormRow>
            <FormRow label="Supplier"><Input placeholder="Supplier name" /></FormRow>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            <FormRow label="Purchase Cost"><Input placeholder="₱0.00" /></FormRow>
            <FormRow label="Invoice Number"><Input placeholder="Invoice #" /></FormRow>
          </div>
          <FormRow label="Date Received" required><Input type="date" /></FormRow>
          <FormRow label="Received By"><Input placeholder="Staff name" /></FormRow>
          <FormRow label="Notes"><Input placeholder="Optional notes" /></FormRow>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 8 }}>
            <Btn variant="secondary" onClick={() => setShowStockInModal(false)}>Cancel</Btn>
            <Btn onClick={() => setShowStockInModal(false)}>Confirm Stock In</Btn>
          </div>
        </Modal>
      )}

      {showStockOutModal && (
        <Modal title="Stock Out" onClose={() => setShowStockOutModal(false)}>
          <FormRow label="Item" required><Select options={inventoryList.map(i => i.name)} placeholder="Select item" /></FormRow>
          <FormRow label="Quantity" required><Input type="number" placeholder="0" /></FormRow>
          <FormRow label="Purpose" required>
            <Select options={['Guest Use', 'Housekeeping', 'Maintenance', 'Kitchen', 'Office', 'Damaged', 'Other']} />
          </FormRow>
          <FormRow label="Issued To"><Input placeholder="Staff name or department" /></FormRow>
          <FormRow label="Date"><Input type="date" /></FormRow>
          <FormRow label="Notes"><Input placeholder="Optional notes" /></FormRow>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 8 }}>
            <Btn variant="secondary" onClick={() => setShowStockOutModal(false)}>Cancel</Btn>
            <Btn onClick={() => setShowStockOutModal(false)}>Confirm Stock Out</Btn>
          </div>
        </Modal>
      )}
    </div>
  )
}
