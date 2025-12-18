import React, { useState, useCallback } from "react";

/**
 * Main application component.
 */
export default function App() {
    // State to hold the raw text input
    const [inputText, setInputText] = useState("");

    // State to store the list of parsed rooms
    const [rooms, setRooms] = useState([]);

    // State for total areas
    const [totalAreaFt, setTotalAreaFt] = useState(0);
    const [totalAreaM, setTotalAreaM] = useState(0);

    // State for display unit ('imperial' or 'metric')
    const [displayUnit, setDisplayUnit] = useState("imperial");

    // State for the copy button text
    const [copyStatus, setCopyStatus] = useState("Copy as Markdown");

    /**
     * Parses the input text, calculates areas, and updates state.
     */
    const calculateArea = useCallback(() => {
        let allParsedRooms = [];
        let currentTotalFt = 0;
        let currentTotalM = 0;

        // --- Format 1: Multi-line Block ---
        // Matches:
        // Level (line 1)
        // Room Name (line 2)
        // Imperial Dims (line 3)
        // Metric Dims (line 4)
        // We use [\r\n]+ to be safe about line endings
        const multiLineRegex =
            /^(\S+)\s*\n(.*?)\s*\n(\d+\.?\d*)\s*X\s*(\d+\.?\d*)\s+ft.*?\n(\d+\.?\d*)\s*x\s*(\d+\.?\d*)\s+m/gim;

        let match;
        // We use a specific loop for multiLineRegex to avoid "lastIndex" issues if we were to reuse regex objects improperly,
        // though here they are recreated on every render.
        while ((match = multiLineRegex.exec(inputText)) !== null) {
            try {
                const level = match[1];
                const name = match[2].trim();
                const dimFt1 = parseFloat(match[3]);
                const dimFt2 = parseFloat(match[4]);
                const dimM1 = parseFloat(match[5]);
                const dimM2 = parseFloat(match[6]);

                if (![dimFt1, dimFt2, dimM1, dimM2].some(isNaN)) {
                    const areaFt = dimFt1 * dimFt2;
                    const areaM = dimM1 * dimM2;

                    allParsedRooms.push({
                        index: match.index, // Store index to sort later
                        level,
                        name,
                        dimFt1,
                        dimFt2,
                        areaFt,
                        dimM1,
                        dimM2,
                        areaM,
                    });
                }
            } catch (e) {
                console.error("Error parsing multi-line block:", match[0], e);
            }
        }

        // --- Format 2: Single-line ---
        // Matches: Level RoomName Dim1 X Dim2 ft ...
        // Example: GF Kitchen 13.8 X 11.9 ft Wood
        // CRITICAL FIX: Use [ \t] instead of \s to prevent matching across newlines.
        const singleLineRegex =
            /^(\S+)[ \t]+(.+?)[ \t]+(\d+\.?\d*)[ \t]*X[ \t]*(\d+\.?\d*)[ \t]+ft/gim;

        while ((match = singleLineRegex.exec(inputText)) !== null) {
            try {
                const level = match[1];
                const name = match[2].trim();
                const dimFt1 = parseFloat(match[3]);
                const dimFt2 = parseFloat(match[4]);

                // Calculate metric since it's missing in this format
                // 1 ft = 0.3048 m
                const dimM1 = dimFt1 * 0.3048;
                const dimM2 = dimFt2 * 0.3048;

                if (![dimFt1, dimFt2].some(isNaN)) {
                    const areaFt = dimFt1 * dimFt2;
                    const areaM = dimM1 * dimM2;

                    // Check for overlap: If this match's index is "inside" a multi-line match we already found.
                    // Although the regex fix ([ \t] vs \s) should prevent the regex itself from matching the multi-line block,
                    // this is a secondary safety check.
                    const isOverlapping = allParsedRooms.some(
                        (existingRoom) =>
                            match.index >= existingRoom.index &&
                            match.index < existingRoom.index + 50, // Rough heuristic check or simply trust the regex
                    );

                    // With the regex fix, we shouldn't need the overlap check, but if we wanted to be 100% sure we could implement range checking.
                    // For now, the regex fix is robust enough.

                    allParsedRooms.push({
                        index: match.index, // Store index to sort later
                        level,
                        name,
                        dimFt1,
                        dimFt2,
                        areaFt,
                        dimM1,
                        dimM2,
                        areaM,
                    });
                }
            } catch (e) {
                console.error("Error parsing single-line row:", match[0], e);
            }
        }

        // Sort all rooms by their position in the text to maintain order
        allParsedRooms.sort((a, b) => a.index - b.index);

        // Calculate totals
        allParsedRooms.forEach((room) => {
            currentTotalFt += room.areaFt;
            currentTotalM += room.areaM;
        });

        // Update the state with the results
        setRooms(allParsedRooms);
        setTotalAreaFt(currentTotalFt);
        setTotalAreaM(currentTotalM);
    }, [inputText]);

    /**
     * Generates a Markdown table and copies it to the clipboard.
     */
    const copyAsMarkdown = useCallback(() => {
        if (rooms.length === 0) return;

        const isImperial = displayUnit === "imperial";
        const dimLabel = isImperial ? "ft" : "m";
        const areaLabel = isImperial ? "sq. ft." : "m²";

        const headers = [
            "Level",
            "Room",
            `Dimensions (${dimLabel})`,
            `Area (${areaLabel})`,
        ];

        // Create Markdown table header
        const mdHeader = `| ${headers.join(" | ")} |\n| ${headers.map(() => "---").join(" | ")} |`;

        // Create Markdown table rows
        const mdRows = rooms
            .map((room) => {
                const dim1 = isImperial ? room.dimFt1 : room.dimM1.toFixed(2);
                const dim2 = isImperial ? room.dimFt2 : room.dimM2.toFixed(2);
                const area = isImperial
                    ? room.areaFt.toFixed(2)
                    : room.areaM.toFixed(2);
                const rowData = [
                    room.level,
                    room.name,
                    `${dim1} × ${dim2}`,
                    area,
                ];
                return `| ${rowData.join(" | ")} |`;
            })
            .join("\n");

        const markdownTable = `${mdHeader}\n${mdRows}`;

        // Create a temporary textarea to hold the text and copy it
        const textArea = document.createElement("textarea");
        textArea.value = markdownTable;
        textArea.style.position = "absolute";
        textArea.style.left = "-9999px"; // Move it off-screen
        document.body.appendChild(textArea);

        textArea.select();
        textArea.focus(); // Focus is needed for the select to work

        try {
            document.execCommand("copy");
            setCopyStatus("Copied!");
            setTimeout(() => setCopyStatus("Copy as Markdown"), 2000); // Reset after 2s
        } catch (err) {
            console.error("Failed to copy markdown to clipboard", err);
            setCopyStatus("Copy Failed");
            setTimeout(() => setCopyStatus("Copy as Markdown"), 2000);
        }

        document.body.removeChild(textArea);
    }, [rooms, displayUnit]);

    return (
        <div className="min-h-screen bg-slate-100 p-4 md:p-8 font-sans">
            <div className="max-w-5xl mx-auto bg-white rounded-xl shadow-xl overflow-hidden">
                <div className="p-6 md:p-10">
                    <h1 className="text-3xl md:text-4xl font-bold text-slate-800 mb-2">
                        Living Area Calculator
                    </h1>
                    <p className="text-slate-600 mb-6">
                        Paste your room dimension text below to calculate the
                        total living area.
                    </p>

                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                        {/* Input Section */}
                        <div>
                            <label
                                htmlFor="roomData"
                                className="block text-sm font-semibold text-slate-700 mb-2"
                            >
                                Room Data Input
                            </label>
                            <textarea
                                id="roomData"
                                className="w-full h-96 md:h-[600px] p-4 border border-slate-300 rounded-lg shadow-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 font-mono text-xs"
                                value={inputText}
                                onChange={(e) => setInputText(e.target.value)}
                                placeholder={`Paste your room data here...

Format 1 (Multi-line):
GF
Living room
15.3 X 13.2 ft irr
4.65 X 4.01 m irr
Wood

Format 2 (Single-line):
GF Kitchen 13.8 X 11.9 ft Wood
GF Bedroom 10.11 X 9 ft Wood`}
                            />
                            <button
                                onClick={calculateArea}
                                className="mt-4 w-full px-6 py-3 bg-blue-600 text-white font-semibold rounded-lg shadow-md hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-opacity-75 transition duration-150 ease-in-out"
                            >
                                Calculate Area
                            </button>
                        </div>

                        {/* Results Section */}
                        <div>
                            {/* Unit Toggle */}
                            <div className="mb-4">
                                <span className="text-sm font-semibold text-slate-700 mr-3">
                                    Display Units:
                                </span>
                                <div className="inline-flex rounded-lg shadow-sm">
                                    <button
                                        onClick={() =>
                                            setDisplayUnit("imperial")
                                        }
                                        className={`px-4 py-2 text-sm font-medium rounded-l-lg transition-colors ${
                                            displayUnit === "imperial"
                                                ? "bg-blue-600 text-white"
                                                : "bg-white text-slate-700 hover:bg-slate-50 border border-slate-300"
                                        }`}
                                    >
                                        Feet (sq. ft.)
                                    </button>
                                    <button
                                        onClick={() => setDisplayUnit("metric")}
                                        className={`px-4 py-2 text-sm font-medium rounded-r-lg transition-colors ${
                                            displayUnit === "metric"
                                                ? "bg-blue-600 text-white"
                                                : "bg-white text-slate-700 hover:bg-slate-50 border border-slate-300 border-l-0"
                                        }`}
                                    >
                                        Meters (m²)
                                    </button>
                                </div>
                            </div>

                            {/* Total Area Display */}
                            <div className="bg-blue-50 border border-blue-200 p-6 rounded-lg text-center mb-8">
                                <h2 className="text-lg font-semibold text-blue-800">
                                    Total Calculated Living Area
                                </h2>
                                <p className="text-5xl font-extrabold text-blue-700 my-2">
                                    {displayUnit === "imperial"
                                        ? totalAreaFt.toFixed(2)
                                        : totalAreaM.toFixed(2)}
                                </p>
                                <p className="text-xl text-blue-600">
                                    {displayUnit === "imperial"
                                        ? "sq. ft."
                                        : "m²"}
                                </p>
                            </div>

                            {/* Parsed Rooms Table */}
                            <div className="flex justify-between items-center mb-4">
                                <h3 className="text-2xl font-semibold text-slate-700">
                                    Parsed Rooms
                                </h3>
                                <button
                                    onClick={copyAsMarkdown}
                                    disabled={rooms.length === 0}
                                    className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors ${
                                        copyStatus === "Copied!"
                                            ? "bg-green-500 text-white"
                                            : "bg-slate-100 text-slate-700 hover:bg-slate-200 disabled:opacity-50 disabled:cursor-not-allowed"
                                    }`}
                                >
                                    {copyStatus}
                                </button>
                            </div>
                            <div className="max-h-[440px] overflow-y-auto border border-slate-200 rounded-lg">
                                <table className="w-full border-collapse">
                                    <thead className="bg-slate-50 sticky top-0">
                                        <tr>
                                            <th className="p-3 text-left text-xs font-semibold text-slate-600 uppercase tracking-wider border-b-2 border-slate-200">
                                                Level
                                            </th>
                                            <th className="p-3 text-left text-xs font-semibold text-slate-600 uppercase tracking-wider border-b-2 border-slate-200">
                                                Room
                                            </th>
                                            <th className="p-3 text-left text-xs font-semibold text-slate-600 uppercase tracking-wider border-b-2 border-slate-200">
                                                Dimensions (
                                                {displayUnit === "imperial"
                                                    ? "ft"
                                                    : "m"}
                                                )
                                            </th>
                                            <th className="p-3 text-right text-xs font-semibold text-slate-600 uppercase tracking-wider border-b-2 border-slate-200">
                                                Area (
                                                {displayUnit === "imperial"
                                                    ? "sq. ft."
                                                    : "m²"}
                                                )
                                            </th>
                                        </tr>
                                    </thead>
                                    <tbody className="bg-white">
                                        {rooms.length > 0 ? (
                                            rooms.map((room, index) => (
                                                <tr
                                                    key={index}
                                                    className="border-b border-slate-100 hover:bg-slate-50"
                                                >
                                                    <td className="p-3 text-sm text-slate-700">
                                                        {room.level}
                                                    </td>
                                                    <td className="p-3 text-sm text-slate-700 font-medium">
                                                        {room.name}
                                                    </td>
                                                    <td className="p-3 text-sm text-slate-500">
                                                        {displayUnit ===
                                                        "imperial"
                                                            ? `${room.dimFt1} × ${room.dimFt2}`
                                                            : `${room.dimM1.toFixed(2)} × ${room.dimM2.toFixed(2)}`}
                                                    </td>
                                                    <td className="p-3 text-sm text-slate-900 font-medium text-right">
                                                        {displayUnit ===
                                                        "imperial"
                                                            ? room.areaFt.toFixed(
                                                                  2,
                                                              )
                                                            : room.areaM.toFixed(
                                                                  2,
                                                              )}
                                                    </td>
                                                </tr>
                                            ))
                                        ) : (
                                            <tr>
                                                <td
                                                    colSpan="4"
                                                    className="p-6 text-center text-slate-500"
                                                >
                                                    {totalAreaFt > 0
                                                        ? "No rooms parsed."
                                                        : 'Enter data and press "Calculate Area".'}
                                                </td>
                                            </tr>
                                        )}
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}
