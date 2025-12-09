import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { AppData, Request, TransactionType } from '../types';

// Font URL (Roboto Regular - Base64 encoded or URL)
// Using a CDN URL for a font that supports Turkish characters
const FONT_URL = 'https://cdnjs.cloudflare.com/ajax/libs/pdfmake/0.1.66/fonts/Roboto/Roboto-Regular.ttf';

const loadFont = async (doc: jsPDF) => {
    try {
        const response = await fetch(FONT_URL);
        const buffer = await response.arrayBuffer();
        const base64 = arrayBufferToBase64(buffer);

        doc.addFileToVFS('Roboto-Regular.ttf', base64);
        doc.addFont('Roboto-Regular.ttf', 'Roboto', 'normal');
        doc.setFont('Roboto');
        return true;
    } catch (error) {
        console.error('Font loading failed:', error);
        return false; // Fallback to default font
    }
};

const arrayBufferToBase64 = (buffer: ArrayBuffer) => {
    let binary = '';
    const bytes = new Uint8Array(buffer);
    const len = bytes.byteLength;
    for (let i = 0; i < len; i++) {
        binary += String.fromCharCode(bytes[i]);
    }
    return window.btoa(binary);
};

export const exportRequestsPDF = async (data: AppData, requests: Request[], t: (key: string) => string, title: string = t('requests.title')) => {
    const doc = new jsPDF();

    // Load Turkish Font
    await loadFont(doc);

    // Title
    doc.setFontSize(18);
    doc.text(title, 14, 20);

    doc.setFontSize(10);
    doc.text(`${t('common.date')}: ${new Date().toLocaleDateString('tr-TR')}`, 14, 28);

    // Table Data
    const tableData = requests.map(req => {
        const costCenter = data.costCenters.find(c => c.id === req.costCenterId);
        const product = data.products.find(p => p.id === req.productId);
        const displayName = product ? product.name : (req.productName || '-');

        const receivedAmount = data.transactions
            .filter(t => t.type === TransactionType.IN && t.requestId === req.id)
            .reduce((sum, t) => sum + t.quantity, 0);

        const remaining = Math.max(0, req.quantity - receivedAmount);

        let statusText = t('requests.statusPending');
        if (req.status === 'APPROVED') statusText = t('requests.statusApproved');
        if (req.status === 'COMPLETED') statusText = t('requests.statusCompleted');
        if (req.status === 'REJECTED') statusText = t('requests.statusRejected');

        return [
            statusText,
            costCenter ? costCenter.name : '-',
            displayName,
            `${req.quantity} ${req.unit}`,
            `${receivedAmount}`,
            `${remaining}`,
            req.requester || '-',
            new Date(req.date).toLocaleDateString('tr-TR'),
            req.notes || '-'
        ];
    });

    // Generate Table
    autoTable(doc, {
        startY: 35,
        head: [[
            t('common.status'),
            t('common.unit'),
            t('common.material'),
            t('common.requested'),
            t('common.received'),
            t('common.remaining'),
            t('common.requester'),
            t('common.date'),
            t('common.notes')
        ]],
        body: tableData,
        styles: {
            font: 'Roboto', // Use the added font
            fontSize: 8,
            cellPadding: 2,
        },
        headStyles: {
            fillColor: [41, 128, 185],
            textColor: 255,
            fontStyle: 'bold'
        },
        alternateRowStyles: {
            fillColor: [245, 245, 245]
        }
    });

    doc.save(`${title.replace(/\s+/g, '_')}_${new Date().toISOString().split('T')[0]}.pdf`);
    doc.save(`${title.replace(/\s+/g, '_')}_${new Date().toISOString().split('T')[0]}.pdf`);
};

export const exportTransactionReceiptPDF = async (
    data: AppData,
    basket: any[],
    meta: {
        type: TransactionType;
        documentNo: string;
        date: string;
        requester: string;
        receiver: string;
        entityName: string; // Supplier or Cost Center Name
        notes: string;
    },
    t: (key: string) => string
) => {
    const doc = new jsPDF();
    await loadFont(doc);

    const title = meta.type === TransactionType.IN ? t('transactions.stockInTitle') : t('transactions.stockOutTitle');

    // Header
    doc.setFontSize(16);
    doc.text(title, 105, 20, { align: 'center' });

    doc.setFontSize(10);
    doc.text(`${t('common.date')}: ${new Date(meta.date).toLocaleDateString('tr-TR')}`, 14, 30);
    doc.text(`${t('common.documentNo')}: ${meta.documentNo || '-'}`, 14, 36);

    const entityLabel = meta.type === TransactionType.IN ? `${t('common.supplier')}:` : `${t('common.costCenter')}:`;
    doc.text(`${entityLabel} ${meta.entityName || '-'}`, 14, 42);

    doc.text(`${t('common.requester')}: ${meta.requester || '-'}`, 120, 30);
    doc.text(`${t('common.receiver')}: ${meta.receiver || '-'}`, 120, 36);

    // Table
    const tableData = basket.map((item, index) => {
        const unitName = data.units.find(u => u.id === item.product.unitId)?.name || '-';
        return [
            (index + 1).toString(),
            item.product.code,
            item.product.name,
            `${item.quantity} ${unitName}`,
            meta.notes || '-'
        ];
    });

    autoTable(doc, {
        startY: 50,
        head: [['#', t('common.stockCode'), t('common.stockName'), t('common.quantity'), t('common.description')]],
        body: tableData,
        styles: {
            font: 'Roboto',
            fontSize: 9,
            cellPadding: 3,
        },
        headStyles: {
            fillColor: meta.type === TransactionType.IN ? [41, 128, 185] : [230, 126, 34], // Blue for IN, Orange for OUT
            textColor: 255,
            fontStyle: 'bold'
        },
        theme: 'grid'
    });

    // Signatures
    const finalY = (doc as any).lastAutoTable.finalY + 20;

    doc.setFontSize(10);
    doc.setFontSize(10);
    doc.text(t('common.deliverer'), 40, finalY, { align: 'center' });
    doc.text('................................', 40, finalY + 10, { align: 'center' });

    doc.text(t('common.receiver'), 160, finalY, { align: 'center' });
    doc.text('................................', 160, finalY + 10, { align: 'center' });

    doc.save(`${title.replace(/\s+/g, '_')}_${meta.documentNo || 'Taslak'}.pdf`);
};
