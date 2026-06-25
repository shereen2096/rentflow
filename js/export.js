// RentFlow Export and Receipt Utilities (Non-Module Global Version)
// Generates CSV spreadsheets and constructs printable invoices/receipts.

(function() {
  function exportToCSV(data, headers, fileName = 'rentflow_export.csv') {
    if (!data || data.length === 0) {
      alert("No data available to export");
      return;
    }
    
    let csvContent = headers.join(",") + "\n";
    
    data.forEach(item => {
      const row = headers.map(header => {
        let cell = item[header] !== undefined && item[header] !== null ? String(item[header]) : '';
        cell = cell.replace(/"/g, '""');
        if (cell.search(/("|,|\n)/g) >= 0) {
          cell = `"${cell}"`;
        }
        return cell;
      });
      csvContent += row.join(",") + "\n";
    });
    
    const blob = new Blob(["\ufeff" + csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.setAttribute("href", url);
    link.setAttribute("download", fileName);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  }

  function printReceipt(payment, tenant, property, location) {
    const receiptWindow = window.open('', '_blank', 'width=800,height=600');
    
    const formatter = new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      maximumFractionDigits: 0
    });

    const billingMonthText = new Date(payment.billingMonth + "-02").toLocaleDateString('en-US', {
      month: 'long',
      year: 'numeric'
    });
    
    const paidDateText = payment.paidAt 
      ? new Date(payment.paidAt).toLocaleDateString('en-IN', { dateStyle: 'long' })
      : 'Pending Approval';

    const receiptContent = `
      <!DOCTYPE html>
      <html lang="en">
      <head>
        <meta charset="UTF-8">
        <title>Receipt_${payment.id}</title>
        <style>
          body {
            font-family: 'Inter', system-ui, -apple-system, sans-serif;
            color: #1e293b;
            padding: 40px;
            line-height: 1.5;
          }
          .header {
            display: flex;
            justify-content: space-between;
            border-bottom: 2px solid #e2e8f0;
            padding-bottom: 20px;
            margin-bottom: 30px;
          }
          .title {
            font-size: 24px;
            font-weight: 800;
            color: #0f172a;
            margin: 0;
            letter-spacing: -0.5px;
          }
          .subtitle {
            color: #64748b;
            font-size: 14px;
          }
          .meta-grid {
            display: grid;
            grid-template-columns: 1fr 1fr;
            gap: 20px;
            margin-bottom: 40px;
          }
          .card {
            background-color: #f8fafc;
            border: 1px solid #e2e8f0;
            border-radius: 8px;
            padding: 15px;
          }
          .card h3 {
            margin-top: 0;
            font-size: 14px;
            color: #64748b;
            text-transform: uppercase;
            letter-spacing: 0.5px;
          }
          .table {
            width: 100%;
            border-collapse: collapse;
            margin-bottom: 40px;
          }
          .table th, .table td {
            padding: 12px;
            text-align: left;
            border-bottom: 1px solid #e2e8f0;
          }
          .table th {
            background-color: #f1f5f9;
            color: #475569;
            font-weight: 600;
          }
          .total-section {
            float: right;
            width: 300px;
            margin-bottom: 40px;
          }
          .total-row {
            display: flex;
            justify-content: space-between;
            padding: 8px 0;
            font-size: 14px;
          }
          .total-row.grand {
            font-size: 18px;
            font-weight: 700;
            color: #0f172a;
            border-top: 2px solid #cbd5e1;
            padding-top: 12px;
          }
          .footer {
            clear: both;
            text-align: center;
            color: #94a3b8;
            font-size: 12px;
            border-top: 1px solid #e2e8f0;
            padding-top: 20px;
            margin-top: 50px;
          }
          .print-btn {
            background-color: #3b82f6;
            color: white;
            border: none;
            padding: 10px 20px;
            border-radius: 6px;
            font-weight: 600;
            cursor: pointer;
            margin-bottom: 20px;
          }
          @media print {
            .print-btn {
              display: none;
            }
            body {
              padding: 0;
            }
          }
        </style>
      </head>
      <body>
        <button class="print-btn" onclick="window.print()">Print Receipt</button>
        
        <div class="header">
          <div>
            <h1 class="title">RENTFLOW</h1>
            <span class="subtitle">Official Rental Payment Receipt</span>
          </div>
          <div style="text-align: right;">
            <div style="font-weight: 700; font-size: 16px;">Receipt #${payment.id}</div>
            <div style="font-size: 13px; color: #64748b;">Date: ${paidDateText}</div>
          </div>
        </div>
        
        <div class="meta-grid">
          <div class="card">
            <h3>Property Details</h3>
            <strong>${property.name}</strong><br>
            House No: ${property.houseNumber}, Floor: ${property.floorNumber}<br>
            Address: ${location ? location.address : 'N/A'}
          </div>
          
          <div class="card">
            <h3>Tenant Information</h3>
            <strong>${tenant.fullName}</strong><br>
            Phone: ${tenant.mobile}<br>
            Email: ${tenant.email}
          </div>
        </div>
        
        <table class="table">
          <thead>
            <tr>
              <th>Description</th>
              <th style="text-align: right;">Amount</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>Rent Charge for Month of ${billingMonthText}</td>
              <td style="text-align: right;">${formatter.format(payment.baseRent)}</td>
            </tr>
            ${payment.maintenanceCharges > 0 ? `
            <tr>
              <td>Maintenance Charges</td>
              <td style="text-align: right;">${formatter.format(payment.maintenanceCharges)}</td>
            </tr>` : ''}
            ${payment.extraCharges > 0 ? `
            <tr>
              <td>Additional Service Charges</td>
              <td style="text-align: right;">${formatter.format(payment.extraCharges)}</td>
            </tr>` : ''}
            ${payment.discounts > 0 ? `
            <tr>
              <td>Discounts Applied</td>
              <td style="text-align: right; color: #16a34a;">-${formatter.format(payment.discounts)}</td>
            </tr>` : ''}
          </tbody>
        </table>
        
        <div class="total-section">
          <div class="total-row">
            <span>Subtotal</span>
            <span>${formatter.format(payment.baseRent + payment.maintenanceCharges + payment.extraCharges)}</span>
          </div>
          <div class="total-row">
            <span>Discounts</span>
            <span>-${formatter.format(payment.discounts)}</span>
          </div>
          <div class="total-row grand">
            <span>Total Paid</span>
            <span>${formatter.format(payment.amountPaid)}</span>
          </div>
          <div style="margin-top: 15px; text-align: right; font-size: 12px; color: #64748b;">
            Payment Method: <span style="text-transform: uppercase; font-weight: 600;">${payment.paymentMode || 'N/A'}</span>
          </div>
        </div>
        
        <div class="footer">
          This is a computer-generated document. No signature is required.<br>
          Thank you for choosing RentFlow.
        </div>
      </body>
      </html>
    `;
    
    receiptWindow.document.write(receiptContent);
    receiptWindow.document.close();
  }

  // Export to global namespace
  window.RentFlowExport = {
    exportToCSV,
    printReceipt
  };
})();
