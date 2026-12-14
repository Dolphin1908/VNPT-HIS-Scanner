export const TreatmentParser = {
    /**
     * Converts a raw treatment log string into a structured clinical timeline using rules.
     * Example input: "20/02: sốt 38.5\n21/02: ceftriaxone\n22/02: giảm sốt"
     * Example output:
     * "Ngày 20/02: bệnh nhân sốt 38.5°C\nNgày 21/02: bắt đầu ceftriaxone\nNgày 22/02: lâm sàng cải thiện"
     * 
     * @param {string} rawText The raw text from the HIS treatment log.
     * @returns {string} The formatted timeline.
     */
    parseTimeline(rawText) {
        if (!rawText) return "";

        const lines = rawText.split('\n').filter(line => line.trim() !== '');
        const parsedLines = [];

        // Basic Regex matching rules
        const dateRegex = /^(\d{1,2}\/\d{1,2})[\s:]*(.*)/i;

        for (const line of lines) {
            let processedLine = line.trim();
            const dateMatch = processedLine.match(dateRegex);

            if (dateMatch) {
                const [, date, content] = dateMatch;
                let narrative = content.trim();

                // Applying basic clinical formatting rules
                if (narrative.toLowerCase().includes('sốt')) {
                    // Try to attach degree symbol if it looks like a temperature 
                    narrative = narrative.replace(/(\d{2}\.?\d?)/, '$1°C');
                    if (!narrative.toLowerCase().includes('bệnh nhân')) {
                        narrative = `bệnh nhân ${narrative}`;
                    }
                }

                if (narrative.toLowerCase().match(/ceftriaxone|kháng sinh|paracetamol/)) {
                    if (!narrative.toLowerCase().includes('bắt đầu') && !narrative.toLowerCase().includes('truyền') && !narrative.toLowerCase().includes('uống')) {
                        narrative = `bắt đầu ${narrative}`;
                    }
                }

                if (narrative.toLowerCase().includes('giảm sốt') || narrative.toLowerCase().includes('đỡ hơn')) {
                    narrative = "lâm sàng cải thiện";
                }

                parsedLines.push(`Ngày ${date}: ${narrative}`);
            } else {
                // If no date prefix, just pass it through with minor cleanup
                parsedLines.push(`- ${processedLine}`);
            }
        }

        return parsedLines.join('\n');
    }
};
