
import React, { useState, useCallback } from 'react';

// TypeScript declarations for libraries loaded from CDN
declare const Papa: any;
declare const XLSX: any;

const App: React.FC = () => {
    const [parsedData, setParsedData] = useState<string[][] | null>(null);
    const [processedData, setProcessedData] = useState<string[][] | null>(null);
    const [fileName, setFileName] = useState<string>('');
    const [error, setError] = useState<string | null>(null);
    const [isLoading, setIsLoading] = useState<boolean>(false);

    const processData = useCallback((data: string[][]): string[][] => {
        const output: string[][] = [];
        const header = ["모델명", "판매가", "선택옵션", "변환된 옵션", "변환된 소비자가"];
        output.push(header);

        // Start from row 1 to skip header in the input file
        for (let i = 1; i < data.length; i++) {
            const row = data[i];
            if (row.length < 3 || !row[0]) {
                continue; // Skip empty or invalid rows
            }

            const modelName = row[0];
            const basePriceStr = row[1];
            const optionsStr = row[2] || '';

            const basePrice = parseInt(basePriceStr, 10);
            if (isNaN(basePrice)) {
                console.warn(`Skipping row ${i + 1} due to invalid base price: ${basePriceStr}`);
                continue;
            }
            
            const newOptions: string[] = [];
            const newPrices: string[] = [];

            // Remove header like [색상=사이즈]
            const cleanOptionsStr = optionsStr.replace(/\[.*?\]\s*\n?/, '');
            const optionLines = cleanOptionsStr.split('\n').filter(line => line.trim() !== '');

            if (optionLines.length === 0) {
                 // Handle cases with no options, just use base price
                 newOptions.push('기본옵션');
                 newPrices.push(String(basePrice));
            } else {
                optionLines.forEach(line => {
                    const parts = line.split('==');
                    if (parts.length < 2) return;

                    const optionName = parts[0].trim();
                    const priceInfo = parts[1].split('=');
                    const surcharge = parseInt(priceInfo[0], 10) || 0;

                    newOptions.push(optionName);
                    newPrices.push(String(basePrice + surcharge));
                });
            }
            
            if (newOptions.length > 0) {
              const newRow = [
                  modelName,
                  basePriceStr,
                  optionsStr,
                  newOptions.join(';'),
                  newPrices.join(';')
              ];
              output.push(newRow);
            }
        }
        return output;
    }, []);

    const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
        const file = event.target.files?.[0];
        if (!file) {
            return;
        }

        setIsLoading(true);
        setError(null);
        setParsedData(null);
        setProcessedData(null);
        setFileName(file.name);

        Papa.parse(file, {
            encoding: "UTF-8",
            skipEmptyLines: true,
            complete: (results: any) => {
                setParsedData(results.data);
                setIsLoading(false);
            },
            error: (err: any) => {
                setError(`CSV parsing error: ${err.message}`);
                setIsLoading(false);
            }
        });
    };
    
    const handleProcess = () => {
        if (!parsedData) {
            setError("No file data to process.");
            return;
        }
        
        setIsLoading(true);
        setError(null);
        setProcessedData(null);

        // Simulate processing delay for user feedback
        setTimeout(() => {
            try {
                const processed = processData(parsedData);
                if (processed.length <= 1) { // Only header
                    setError("No valid data found to process in the file.");
                } else {
                    setProcessedData(processed);
                }
            } catch (e: any) {
                setError(`An error occurred during processing: ${e.message}`);
            } finally {
                setIsLoading(false);
            }
        }, 500);
    };

    const handleDownload = () => {
        if (!processedData) return;
        const worksheet = XLSX.utils.aoa_to_sheet(processedData);
        const workbook = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(workbook, worksheet, 'Sheet1');
        
        const originalFileName = fileName.substring(0, fileName.lastIndexOf('.'));
        XLSX.writeFile(workbook, `${originalFileName}_processed.xlsx`);
    };

    return (
        <div className="min-h-screen bg-slate-100 flex items-center justify-center p-4 font-sans">
            <div className="w-full max-w-5xl mx-auto bg-white rounded-2xl shadow-2xl p-8 transition-all duration-300">
                <header className="text-center mb-8">
                    <h1 className="text-4xl font-extrabold text-slate-800">CSV Product Option Processor</h1>
                    <p className="text-slate-500 mt-2">Upload a CSV, process product options, and download the result as an Excel file.</p>
                </header>

                <main>
                    <div className="border-2 border-dashed border-slate-300 rounded-xl p-8 flex flex-col items-center justify-center text-center bg-slate-50">
                        <svg xmlns="http://www.w3.org/2000/svg" className="h-16 w-16 text-violet-500 mb-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1}>
                            <path strokeLinecap="round" strokeLinejoin="round" d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
                        </svg>

                        <label htmlFor="file-upload" className="relative cursor-pointer bg-violet-600 text-white font-bold py-3 px-6 rounded-lg shadow-md hover:bg-violet-700 transition-all duration-300 ease-in-out">
                            <span>{fileName ? 'Select Another File' : 'Select a CSV File'}</span>
                            <input id="file-upload" name="file-upload" type="file" className="sr-only" accept=".csv" onChange={handleFileChange} />
                        </label>
                        {fileName && <p className="text-slate-600 mt-4 text-sm">Selected: <span className="font-medium">{fileName}</span></p>}
                    </div>

                    {parsedData && !processedData && (
                         <div className="text-center mt-6">
                            <button
                                onClick={handleProcess}
                                className="bg-blue-600 text-white font-bold py-3 px-8 rounded-lg shadow-md hover:bg-blue-700 transition-all duration-300 ease-in-out disabled:bg-slate-400 disabled:cursor-not-allowed"
                                disabled={isLoading}
                            >
                                변환하기 (Process File)
                            </button>
                        </div>
                    )}
                    
                    {isLoading && <div className="text-center mt-6 text-violet-600 font-semibold">Processing...</div>}
                    {error && <div className="text-center mt-6 text-red-500 bg-red-100 p-3 rounded-lg">{error}</div>}

                    {processedData && (
                        <div className="mt-10">
                            <div className="flex justify-between items-center mb-4">
                                <h2 className="text-2xl font-bold text-slate-700">Processing Result Preview</h2>
                                <button
                                    onClick={handleDownload}
                                    className="flex items-center gap-2 bg-green-600 text-white font-bold py-3 px-6 rounded-lg shadow-md hover:bg-green-700 transition-all duration-300 ease-in-out disabled:bg-slate-400 disabled:cursor-not-allowed"
                                    disabled={isLoading || !processedData}
                                >
                                    <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
                                        <path fillRule="evenodd" d="M3 17a1 1 0 011-1h12a1 1 0 110 2H4a1 1 0 01-1-1zm3.293-7.707a1 1 0 011.414 0L9 10.586V3a1 1 0 112 0v7.586l1.293-1.293a1 1 0 111.414 1.414l-3 3a1 1 0 01-1.414 0l-3-3a1 1 0 010-1.414z" clipRule="evenodd" />
                                    </svg>
                                    엑셀 다운로드 (Download Excel)
                                </button>
                            </div>
                            
                            <div className="overflow-x-auto border border-slate-200 rounded-lg shadow-sm max-h-96">
                                <table className="w-full text-sm text-left text-slate-500">
                                    <thead className="text-xs text-slate-700 uppercase bg-slate-100 sticky top-0">
                                        <tr>
                                            {processedData[0].map((header, index) => (
                                                <th key={index} scope="col" className="px-6 py-3 whitespace-nowrap font-semibold">
                                                    {header}
                                                </th>
                                            ))}
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {processedData.slice(1, 21).map((row, rowIndex) => (
                                            <tr key={rowIndex} className="bg-white border-b hover:bg-slate-50">
                                                {row.map((cell, cellIndex) => (
                                                    <td key={cellIndex} className="px-6 py-4 whitespace-nowrap max-w-xs truncate" title={cell}>
                                                        {cell}
                                                    </td>
                                                ))}
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                            {processedData.length > 21 && (
                                <p className="text-center text-sm text-slate-500 mt-2">Showing first 20 rows of {processedData.length - 1} total records.</p>
                            )}
                        </div>
                    )}
                </main>
            </div>
        </div>
    );
};

export default App;
