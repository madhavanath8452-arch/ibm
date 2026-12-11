import PDFDocument from 'pdfkit';
import type { ScanReport } from '@shared/scanner';

function writeSectionHeading(doc: PDFKit.PDFDocument, title: string): void {
  if (doc.y > 700) {
    doc.addPage();
  }
  doc.moveDown(0.75);
  doc.font('Helvetica-Bold').fontSize(13).fillColor('#1A1A1B').text(title);
  doc
    .moveTo(doc.page.margins.left, doc.y + 2)
    .lineTo(doc.page.width - doc.page.margins.right, doc.y + 2)
    .lineWidth(0.75)
    .strokeColor('#CCCCCC')
    .stroke();
  doc.moveDown(0.45);
}

function writeKeyValue(doc: PDFKit.PDFDocument, label: string, value: string): void {
  doc
    .font('Helvetica-Bold')
    .fontSize(9.5)
    .fillColor('#333333')
    .text(`${label}: `, { continued: true });
  doc.font('Helvetica').fontSize(9.5).fillColor('#1A1A1B').text(value);
}

export function generateScanPdfBuffer(report: ScanReport): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({
      size: 'A4',
      margin: 48,
      info: {
        Title: `Security Assessment Report - ${report.normalizedUrl}`,
        Author: 'Cybersecurity Vulnerability Scanner',
        Subject: 'Non-invasive Web Security Assessment',
      },
    });

    const chunks: Buffer[] = [];
    doc.on('data', (chunk: Buffer) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    // Header Banner
    doc
      .font('Helvetica-Bold')
      .fontSize(18)
      .fillColor('#1A1A1B')
      .text('Cybersecurity Vulnerability Scanner');
    doc
      .font('Helvetica')
      .fontSize(10.5)
      .fillColor('#555555')
      .text('Security Assessment Report (Non-Invasive Assessment)');
    doc.moveDown(0.5);

    writeKeyValue(doc, 'Target Website', report.normalizedUrl);
    writeKeyValue(doc, 'Scan ID', report.id);
    writeKeyValue(doc, 'Scan Started', report.startedAt);
    writeKeyValue(doc, 'Scan Completed', report.completedAt ?? 'In progress / N/A');
    writeKeyValue(doc, 'Scan Status', report.status.toUpperCase());
    if (report.durationMs !== null) {
      writeKeyValue(doc, 'Duration', `${report.durationMs} ms`);
    }

    // Risk Assessment Summary
    writeSectionHeading(doc, '1. Overall Risk Assessment');
    if (report.riskAssessment) {
      writeKeyValue(
        doc,
        'Risk Score',
        `${report.riskAssessment.score} / 100 (${report.riskAssessment.rating})`
      );
      writeKeyValue(doc, 'Total Findings', String(report.riskAssessment.totalFindings));
      const counts = report.riskAssessment.countsBySeverity;
      writeKeyValue(
        doc,
        'Severity Breakdown',
        `Critical: ${counts.Critical} | High: ${counts.High} | Medium: ${counts.Medium} | Low: ${counts.Low} | Informational: ${counts.Informational}`
      );
      doc.moveDown(0.25);
      doc
        .font('Helvetica')
        .fontSize(9)
        .fillColor('#444444')
        .text(`Methodology: ${report.riskAssessment.methodologyDescription}`);
      doc.moveDown(0.2);
      doc
        .font('Helvetica-Oblique')
        .fontSize(8.5)
        .fillColor('#555555')
        .text(`Disclaimer: ${report.riskAssessment.disclaimer}`);
    } else {
      doc
        .font('Helvetica')
        .fontSize(9.5)
        .fillColor('#A82300')
        .text(`Assessment did not complete: ${report.errorMessage ?? 'Target unreachable'}`);
    }

    // Reachability
    writeSectionHeading(doc, '2. Reachability & Redirect Trace');
    if (report.reachability) {
      writeKeyValue(doc, 'Reachable', report.reachability.reachable ? 'Yes' : 'No');
      writeKeyValue(doc, 'Final URL', report.reachability.finalUrl ?? 'N/A');
      writeKeyValue(
        doc,
        'HTTP Status',
        report.reachability.statusCode !== null ? String(report.reachability.statusCode) : 'N/A'
      );
      writeKeyValue(
        doc,
        'Resolved IPs',
        report.reachability.resolvedIps.length > 0
          ? report.reachability.resolvedIps.join(', ')
          : 'None'
      );
      if (report.reachability.redirectChain.length > 0) {
        doc.moveDown(0.2);
        doc.font('Helvetica-Bold').fontSize(9).text('Redirect Chain:');
        for (const hop of report.reachability.redirectChain) {
          doc
            .font('Helvetica')
            .fontSize(8.5)
            .text(`  [${hop.statusCode}] ${hop.fromUrl} -> ${hop.toUrl}`);
        }
      }
      if (report.reachability.errorMessage) {
        writeKeyValue(doc, 'Error', report.reachability.errorMessage);
      }
    }

    // Security Headers
    writeSectionHeading(doc, '3. HTTP Security Header Analysis');
    if (report.headers.length === 0) {
      doc.font('Helvetica').fontSize(9.5).text('No HTTP headers analyzed.');
    } else {
      for (const header of report.headers) {
        if (doc.y > 720) doc.addPage();
        doc
          .font('Helvetica-Bold')
          .fontSize(9.5)
          .fillColor('#1A1A1B')
          .text(`${header.headerName} [${header.status}]`);
        doc
          .font('Helvetica')
          .fontSize(8.8)
          .fillColor('#333333')
          .text(`  Observed Value: ${header.observedValue ?? 'Missing'}`);
        doc.text(`  Context: ${header.contextAndLimitations}`);
        doc.text(`  Remediation: ${header.remediation}`);
        doc.moveDown(0.25);
      }
    }

    // HTTPS / TLS
    writeSectionHeading(doc, '4. HTTPS & SSL/TLS Assessment');
    if (report.tls) {
      writeKeyValue(doc, 'Status', report.tls.status);
      writeKeyValue(doc, 'HTTPS Supported', report.tls.httpsSupported ? 'Yes' : 'No');
      writeKeyValue(doc, 'TLS Connected', report.tls.tlsConnected ? 'Yes' : 'No');
      writeKeyValue(doc, 'Protocol Version', report.tls.protocolVersion ?? 'Not available');
      writeKeyValue(
        doc,
        'Certificate Valid',
        report.tls.certificateValid === null
          ? 'Not verified'
          : report.tls.certificateValid
            ? 'Yes'
            : 'No'
      );
      writeKeyValue(doc, 'Certificate Issuer', report.tls.issuer ?? 'Not available');
      writeKeyValue(doc, 'Certificate Subject', report.tls.subject ?? 'Not available');
      writeKeyValue(doc, 'Valid From', report.tls.validFrom ?? 'Not available');
      writeKeyValue(doc, 'Valid To', report.tls.validTo ?? 'Not available');
      writeKeyValue(
        doc,
        'Hostname Match',
        report.tls.hostnameMatch === null
          ? 'Not verified'
          : report.tls.hostnameMatch
            ? 'Yes'
            : 'Mismatch'
      );
      if (report.tls.authorizationError) {
        writeKeyValue(doc, 'TLS Authorization Detail', report.tls.authorizationError);
      }
      doc
        .font('Helvetica-Oblique')
        .fontSize(8.5)
        .fillColor('#555555')
        .text(`Limitation Note: ${report.tls.limitationNote}`);
    } else {
      doc.font('Helvetica').fontSize(9.5).text('TLS inspection was not performed.');
    }

    // Server Info
    writeSectionHeading(doc, '5. Server Information Disclosure');
    if (report.serverInfo) {
      writeKeyValue(doc, 'Web Server', report.serverInfo.webServer);
      writeKeyValue(doc, 'Server Version', report.serverInfo.serverVersion);
      writeKeyValue(doc, 'X-Powered-By', report.serverInfo.poweredBy);
      writeKeyValue(doc, 'Content-Type', report.serverInfo.contentType ?? 'Not detected');
      if (report.serverInfo.technologies.length > 0) {
        doc.moveDown(0.2);
        for (const tech of report.serverInfo.technologies) {
          doc
            .font('Helvetica')
            .fontSize(8.8)
            .text(
              `  - ${tech.category}: ${tech.name}${tech.version ? ` (${tech.version})` : ''} [${tech.evidenceHeader}]`
            );
        }
      }
      doc.font('Helvetica-Oblique').fontSize(8.5).fillColor('#555555').text(report.serverInfo.note);
    } else {
      doc.font('Helvetica').fontSize(9.5).text('Server information not available.');
    }

    // Sensitive Exposure Indicators
    writeSectionHeading(doc, '6. Non-Invasive Exposure Checks');
    if (report.exposures.length === 0) {
      doc.font('Helvetica').fontSize(9.5).text('Exposure checks did not run.');
    } else {
      for (const exp of report.exposures) {
        if (doc.y > 720) doc.addPage();
        doc
          .font('Helvetica-Bold')
          .fontSize(9.2)
          .fillColor('#1A1A1B')
          .text(`${exp.label} [${exp.status}]`);
        doc.font('Helvetica').fontSize(8.8).fillColor('#333333').text(`  URL: ${exp.checkedUrl}`);
        doc.text(`  Evidence: ${exp.evidence}`);
        doc.moveDown(0.2);
      }
    }

    // Detailed Findings
    writeSectionHeading(doc, '7. Detailed Findings & Remediations');
    if (report.findings.length === 0) {
      doc
        .font('Helvetica')
        .fontSize(9.5)
        .text('No security weaknesses were detected by the automated non-invasive checks.');
    } else {
      report.findings.forEach((finding, index) => {
        if (doc.y > 680) doc.addPage();
        doc
          .font('Helvetica-Bold')
          .fontSize(10)
          .fillColor('#1A1A1B')
          .text(`${index + 1}. [${finding.severity}] ${finding.title}`);
        doc
          .font('Helvetica')
          .fontSize(8.8)
          .fillColor('#333333')
          .text(`  Category: ${finding.category} | Resource: ${finding.affectedUrl}`);
        doc.text(`  Evidence: ${finding.evidence}`);
        doc.text(`  Explanation: ${finding.explanation}`);
        doc.text(`  Remediation: ${finding.remediation}`);
        doc.moveDown(0.35);
      });
    }

    // Scan Limitations
    writeSectionHeading(doc, '8. Scan Limitations & Scope');
    for (const limitation of report.limitations) {
      doc.font('Helvetica').fontSize(9).fillColor('#444444').text(`• ${limitation}`);
    }

    doc.end();
  });
}
