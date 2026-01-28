import React, { useState } from 'react';
import { PDFDocument } from 'pdf-lib';
import * as pdfjsLib from 'pdfjs-dist';
import JSZip from 'jszip';
import { saveAs } from 'file-saver';

// Linking the Worker for PDF.js 5.x
pdfjsLib.GlobalWorkerOptions.workerSrc = `https://cdnjs.cloudflare.com/ajax/libs/pdf.js/${pdfjsLib.version}/pdf.worker.min.mjs`;

const PayslipSplitter = () => {
  const [isProcessing, setIsProcessing] = useState(false);
  const [progress, setProgress] = useState(0);
  const [status, setStatus] = useState('');

  const handleFile = async (e) => {
    const file = e.target.files[0];
    if (!file) return;

    setIsProcessing(true);
    setStatus('Reading Master PDF...');
    setProgress(0);

    try {
      const arrayBuffer = await file.arrayBuffer();
      const mainPdfDoc = await PDFDocument.load(arrayBuffer);
      const pdfTextDoc = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;
      
      const zip = new JSZip();
      const totalPages = mainPdfDoc.getPageCount();

      // THE MASTER LOOP: Handles every page in the 60-page PDF
      for (let i = 0; i < totalPages; i++) {
        const pageNumber = i + 1;
        setStatus(`Analyzing Page ${pageNumber} of ${totalPages}...`);
        setProgress(Math.round((pageNumber / totalPages) * 100));

        const page = await pdfTextDoc.getPage(pageNumber);
        const textContent = await page.getTextContent();
        const items = textContent.items.map(item => item.str.trim());
        
        let empName = "";
        let empId = "";

        // DATA EXTRACTION LOGIC
        for (let j = 0; j < items.length; j++) {
          const currentText = items[j];

          // 1. Locate and Capture Employee ID
          if (currentText === "Employee ID") {
            // We look at the next few items in case there are empty strings
            empId = items[j + 1] || items[j + 2] || "";
          }

          // 2. Locate and Capture Employee Name
          if (currentText === "Employee Name") {
            // Usually "Aditya Kumar Gupta" follows the label
            empName = items[j + 1] || items[j + 2] || "";
          }

          // Break early if we've successfully stored both variables for this page
          if (empName && empId) break;
        }

        // --- THE NAMING RULE EXECUTION ---
        // 1. Turn "Aditya Kumar Gupta" -> "Aditya_Kumar_Gupta"
        const cleanName = empName.replace(/\s+/g, '_').replace(/[^a-zA-Z0-9_]/g, '');
        // 2. Ensure ID is clean
        const cleanId = empId.replace(/[^a-zA-Z0-9]/g, '');

        // 3. Construct final string: "Name_ID.pdf"
        const fileName = (cleanName && cleanId) 
          ? `${cleanName}_${cleanId}.pdf` 
          : `Unknown_Page_${pageNumber}.pdf`;

        // --- SPLITTING EXECUTION ---
        const newDoc = await PDFDocument.create();
        const [copiedPage] = await newDoc.copyPages(mainPdfDoc, [i]);
        newDoc.addPage(copiedPage);
        const pdfBytes = await newDoc.save();

        zip.file(fileName, pdfBytes);
      }

      setStatus('Finalizing ZIP archive...');
      const zipBlob = await zip.generateAsync({ type: 'blob' });
      saveAs(zipBlob, `UT_Split_Payslips_${new Date().toLocaleDateString()}.zip`);
      setStatus('✅ Success! Files are ready.');

    } catch (err) {
      console.error(err);
      setStatus('❌ Error: Could not process master PDF.');
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <div style={styles.container}>
      <div style={styles.card}>
        <h1 style={styles.header}>UT Payslip Splitter</h1>
        <p style={styles.info}>Automated Name & ID File Generation</p>
        
        <div style={styles.uploadSection}>
          <label style={isProcessing ? styles.labelDisabled : styles.labelActive}>
            {isProcessing ? 'Processing...' : '📁 Select Master PDF'}
            <input 
               type="file" 
               accept=".pdf" 
               onChange={handleFile} 
               disabled={isProcessing} 
               style={{ display: 'none' }} 
            />
          </label>
        </div>

        {isProcessing && (
          <div style={styles.progressWrapper}>
            <div style={styles.progressRail}>
              <div style={{ ...styles.progressFill, width: `${progress}%` }}></div>
            </div>
            <p style={styles.statusText}>{status}</p>
          </div>
        )}
        
        {!isProcessing && status.includes('✅') && (
          <div style={styles.successBox}>{status}</div>
        )}
      </div>
    </div>
  );
};

const styles = {
  container: { height: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#f0f4f8' },
  card: { background: 'white', padding: '40px', borderRadius: '16px', boxShadow: '0 10px 25px rgba(0,0,0,0.1)', width: '420px', textAlign: 'center' },
  header: { color: '#1a365d', fontSize: '24px', margin: '0 0 8px 0' },
  info: { color: '#718096', fontSize: '14px', marginBottom: '32px' },
  uploadSection: { marginBottom: '24px' },
  labelActive: { background: '#2b6cb0', color: 'white', padding: '14px 28px', borderRadius: '10px', cursor: 'pointer', fontWeight: '600', display: 'inline-block' },
  labelDisabled: { background: '#cbd5e0', color: '#718096', padding: '14px 28px', borderRadius: '10px', display: 'inline-block' },
  progressWrapper: { marginTop: '20px' },
  progressRail: { background: '#edf2f7', height: '10px', borderRadius: '5px', overflow: 'hidden' },
  progressFill: { background: '#48bb78', height: '100%', transition: 'width 0.3s ease' },
  statusText: { marginTop: '12px', fontSize: '13px', color: '#4a5568' },
  successBox: { background: '#f0fff4', color: '#2f855a', padding: '12px', borderRadius: '8px', border: '1px solid #c6f6d5', fontWeight: '600' }
};

export default PayslipSplitter;