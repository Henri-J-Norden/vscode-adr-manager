import * as vscode from "vscode";
import { allDiagnostics } from "./diagnostics-collection";
import { createShortTitle, naturalCase2titleCase, naturalCase2snakeCase, containsInvalidTitleCharacters } from "../plugins/utils";
import { md2adr } from "../plugins/parser";

/**
 * Returns an array of MADR-related diagnostics for the specified text document
 * @param doc The TextDocument object for which the diagnostics will be created
 */
export async function getDiagnostics(doc: vscode.TextDocument): Promise<vscode.Diagnostic[]> {
	const diagnostics = new Array<vscode.Diagnostic>();
	// indices of required fields for detecting empty fields of a MADR
	let indicesOfRequiredFields = {
		title: -1,
		contextAndProblemStatement: -1,
		consideredOptions: -1,
		decisionOutcome: -1,
		chosenOption: -1,
		explanation: -1,
	};

	const rawText = doc.getText();
	const textLines = rawText.split(/\r\n|\n/);
	diagnostics.push(...getParserDiagnostics(rawText, textLines));

	// Array of considered options under 'Considered Options' subheader
	const consideredOptions = await extractListItems(doc.uri, "Considered Options");

	let insideProsAndCons = false;
	let hasProsAndConsSection = false;
	const prosAndConsSubsectionTitles: string[] = [];

	for (let i = 0; i < textLines.length; i++) {
		// track whether we are inside the 'Pros and Cons of the Options' section
		if (/^## Pros and Cons of the Options/i.test(textLines[i])) {
			insideProsAndCons = true;
			hasProsAndConsSection = true;
		} else if (/^## /i.test(textLines[i])) {
			insideProsAndCons = false;
		}

		// check required fields
		if (indicesOfRequiredFields.title === -1 && /^#\s.*/.test(textLines[i])) {
			indicesOfRequiredFields.title = i;
			const titleText = textLines[i].replace(/^#\s/, "");
			if (containsInvalidTitleCharacters(titleText)) {
				diagnostics.push(
					allDiagnostics.title.invalidCharacters(i, 2, i, textLines[i].length)
				);
			}
		}
		if (
			indicesOfRequiredFields.contextAndProblemStatement === -1 &&
			/^## Context and Problem Statement/i.test(textLines[i])
		) {
			indicesOfRequiredFields.contextAndProblemStatement = i;
		}
		if (indicesOfRequiredFields.consideredOptions === -1 && /^## Considered Options/i.test(textLines[i])) {
			indicesOfRequiredFields.consideredOptions = i;
		}
		if (indicesOfRequiredFields.decisionOutcome === -1 && /^## Decision Outcome/i.test(textLines[i])) {
			indicesOfRequiredFields.decisionOutcome = i;
		}

		// check header lines
		if (textLines[i].startsWith("#", 0)) {
			diagnostics.push(...getHeaderDiagnostics(textLines[i], i));
		}

		// check if chosen option exists in considered options
		if (/^Chosen option:/i.test(textLines[i])) {
			indicesOfRequiredFields.chosenOption = i;
			const becauseMatch = textLines[i].match(/", because .+/);
			if (becauseMatch) {
				indicesOfRequiredFields.explanation = i;
			}
			if (
				consideredOptions.findIndex((option) => {
					return (
						createShortTitle(option.trim().replace(/"/g, "'")) ===
						createShortTitle(getChosenOptionFromLine(textLines[i]).trim().replace(/"/g, "'"))
					);
				}) === -1
			) {
				diagnostics.push(getInvalidChosenOptionDiagnostic(textLines[i], i));
			}
		}

		// check if ### subsection under Pros and Cons is listed in Considered Options
		if (insideProsAndCons && /^###\s.*/.test(textLines[i])) {
			const optionTitle = textLines[i].replace(/^###\s/, "");
			prosAndConsSubsectionTitles.push(optionTitle);
			if (
				consideredOptions.findIndex((option) => {
					return (
						createShortTitle(option.trim().replace(/"/g, "'")) ===
						createShortTitle(optionTitle.trim().replace(/"/g, "'"))
					);
				}) === -1
			) {
				diagnostics.push(
					allDiagnostics.prosAndConsSubsectionNotInConsideredOptions(i, 4, i, textLines[i].length)
				);
			}
		}
	}

	// check if considered options have a subsection under Pros and Cons (only when section exists)
	if (hasProsAndConsSection && indicesOfRequiredFields.consideredOptions !== -1) {
		for (let i = indicesOfRequiredFields.consideredOptions + 1; i < textLines.length; i++) {
			if (/^##\s/.test(textLines[i])) {
				break;
			}
			const listMatch = textLines[i].match(/^[+*-]\s(.+)/);
			if (listMatch) {
				const optionTitle = listMatch[1];
				if (
					prosAndConsSubsectionTitles.findIndex((title) => {
						return (
							createShortTitle(title.trim().replace(/"/g, "'")) ===
							createShortTitle(optionTitle.trim().replace(/"/g, "'"))
						);
					}) === -1
				) {
					diagnostics.push(
						allDiagnostics.consideredOptionNotInProsAndCons(i, 0, i, textLines[i].length)
					);
				}
			}
		}
	}

	// add diagnostics regarding required fields
	diagnostics.push(...getRequiredFieldsDiagnostics(indicesOfRequiredFields, textLines));

	// add diagnostics regarding filename-title consistency
	const filenameDiagnostic = getFilenameMismatchDiagnostic(doc.fileName, indicesOfRequiredFields.title, textLines);
	if (filenameDiagnostic) {
		diagnostics.push(filenameDiagnostic);
	}

	return diagnostics;
}

function getParserDiagnostics(rawText: string, textLines: string[]): vscode.Diagnostic[] {
	const parserDiagnostics = new Array<vscode.Diagnostic>();
	const adr = md2adr(rawText);
	if (!adr || !adr.parseErrors || adr.parseErrors.length === 0) {
		return parserDiagnostics;
	}
	for (const error of adr.parseErrors) {
		const lineIndex = Math.min(Math.max(error.line - 1, 0), textLines.length - 1);
		const lineText = textLines[lineIndex] ?? "";
		const lineLength = lineText.length;
		const startCharacter = Math.min(Math.max(error.charPosition, 0), lineLength);
		parserDiagnostics.push({
			severity: vscode.DiagnosticSeverity.Error,
			message: `Parsing error at line ${error.line}, position ${error.charPosition}: ${error.message}`,
			code: "madr-parse-error",
			source: "ADR Manager",
			range: new vscode.Range(lineIndex, startCharacter, lineIndex, lineLength),
		});
	}
	return parserDiagnostics;
}

/**
 * Returns an array of diagnostics related to a heading of a MADR.
 * @param line The heading line to check for diagnostics
 */
function getHeaderDiagnostics(line: string, lineNumber: number): vscode.Diagnostic[] {
	const headerDiagnostics = new Array<vscode.Diagnostic>();

	// Check header and subheader lines for title casing
	if (/^#{1,2}\s.*/.test(line) && !isHeaderInTitleCase(line)) {
		headerDiagnostics.push(allDiagnostics.headerNotInTitleCase(lineNumber, 0, lineNumber, line.length));
	}

	return headerDiagnostics;
}

/**
 * Returns an array of diagnostics related to required fields of a MADR.
 * @param indices An object with the line number of each required field of a MADR (-1 if not present)
 * @param lines A string array of the document's text lines
 * @returns An array of diagnostics related to required fields of a MADR
 */
function getRequiredFieldsDiagnostics(
	indices: {
		title: number;
		contextAndProblemStatement: number;
		consideredOptions: number;
		decisionOutcome: number;
		chosenOption: number;
		explanation: number;
	},
	lines: string[]
): vscode.Diagnostic[] {
	const requiredFieldsDiagnostics = new Array<vscode.Diagnostic>();

	// check presence of required fields
	if (indices.title === -1) {
		requiredFieldsDiagnostics.push(allDiagnostics.title.missing(0, 0, 0, 1));
	}
	if (indices.contextAndProblemStatement === -1) {
		requiredFieldsDiagnostics.push(allDiagnostics.contextAndProblemStatement.missing(0, 0, 0, 1));
	}
	if (indices.consideredOptions === -1) {
		requiredFieldsDiagnostics.push(allDiagnostics.consideredOptions.missing(0, 0, 0, 1));
	}
	if (indices.decisionOutcome === -1) {
		requiredFieldsDiagnostics.push(allDiagnostics.decisionOutcome.missing(0, 0, 0, 1));
	}
	if (indices.chosenOption === -1 && indices.decisionOutcome !== -1) {
		requiredFieldsDiagnostics.push(allDiagnostics.chosenOption.missing(indices.decisionOutcome, 0, indices.decisionOutcome, lines[indices.decisionOutcome].length));
	}
	if (indices.explanation === -1 && indices.chosenOption !== -1) {
		requiredFieldsDiagnostics.push(allDiagnostics.explanation.missing(indices.chosenOption, 0, indices.chosenOption, lines[indices.chosenOption].length));
	}

	// check if present required fields are empty
	Object.entries(indices).forEach(([key, value]) => {
		if (value !== -1) {
			// also check if a section is the last section of the ADR (i.e., there is no (sub)header line after it)
			const headerIndex = getIndexOfFirstHeaderLine(lines.slice(value + 1));
			const indexOfNextHeaderLine = value + (headerIndex !== -1 ? headerIndex : lines.length - 1) + 1;

			// if section is empty
			if (
				!lines
					.slice(value + 1, indexOfNextHeaderLine)
					.join("\n")
					.replace(/\s/g, "")
			) {
				const diagnosticKey = key as keyof typeof indices;
				if (diagnosticKey !== "title" && diagnosticKey !== "chosenOption" && diagnosticKey !== "explanation") {
					requiredFieldsDiagnostics.push(
						allDiagnostics[diagnosticKey].empty(
							value + 1,
							0,
							indexOfNextHeaderLine,
							lines[indexOfNextHeaderLine - 1].length
						)
					);
				}
			}
		}
	});

	return requiredFieldsDiagnostics;
}

/**
 * Returns a diagnostic if the file name does not match the ADR title.
 * The expected file name (excluding the number prefix and .md extension) is naturalCase2snakeCase(title).
 * @param fileName The full path of the document
 * @param titleLineIndex The line index of the title header (-1 if not present)
 * @param lines A string array of the document's text lines
 * @returns A diagnostic if the file name does not match the title, or undefined
 */
function getFilenameMismatchDiagnostic(
	fileName: string,
	titleLineIndex: number,
	lines: string[]
): vscode.Diagnostic | undefined {
	if (titleLineIndex === -1) {
		return undefined;
	}
	const titleText = lines[titleLineIndex].replace(/^#\s/, "");
	if (containsInvalidTitleCharacters(titleText) || titleText.trim() === "") {
		return undefined;
	}
	const expectedFileNamePart = naturalCase2snakeCase(titleText);
	const baseName = fileName.split("/").pop() ?? "";
	const numberPrefix = baseName.match(/^\d{4}[-_]/)?.[0] ?? "";
	const expectedFileName = `${numberPrefix}${expectedFileNamePart}.md`;
	const actualFileNamePart = baseName.replace(/^\d{4}[-_]/, "").replace(/\.md$/, "").replace(/_/g, "-");
	if (expectedFileNamePart !== actualFileNamePart) {
		return allDiagnostics.title.filenameMismatch(titleLineIndex, 2, titleLineIndex, lines[titleLineIndex].length, expectedFileName);
	}
	return undefined;
}

/**
 * Returns a diagnostic stating that the chosen option is not listed in the list of considered options
 * @param line The line containing the chosen option
 */
function getInvalidChosenOptionDiagnostic(line: string, lineNumber: number): vscode.Diagnostic {
	const indexOfFirstQuote = line.indexOf('"', 0);
	const indexOfSecondQuote = line.indexOf('"', indexOfFirstQuote + 1);
	return {
		severity: vscode.DiagnosticSeverity.Error,
		message: "Chosen option is not in the list of considered options.",
		code: "madr-chosen-option-not-in-considered-options",
		source: "ADR Manager",
		range: new vscode.Range(lineNumber, 0, lineNumber, indexOfSecondQuote + 1),
	};
}

/**
 * Returns true iff the specified line is written in title case.
 * @param line The line to check
 */
function isHeaderInTitleCase(line: string): boolean {
	return line === naturalCase2titleCase(line);
}

/**
 * Returns every list item under a specified heading in a given file (specified by the file URI).
 * @param fileUri The URI of the file to extract list items from
 * @param heading The name of the heading under which the list items will be extracted, excluding the preceding
 * 				  "#" symbols and whitespace used in Markdown for heading syntax
 * @returns A Promise object which resolves to a string array of list items under the specified heading
 */
async function extractListItems(fileUri: vscode.Uri, heading: string): Promise<string[]> {
	// Get text from file
	const file = await vscode.workspace.openTextDocument(fileUri);
	const text = file.getText();

	// This regex matches zero-width characters which have a heading before it and one or more list items after it.
	// The regex does not match "#" symbols in headings or list symbols, like "*", "-", "+".
	// The result of matchAll is a two-dimensional array with entries in the form of [zero-width character, heading, list item].
	const regex = /(?<=#{1,6} (.*)\n(?:(?!#).*\n)*)(?=[+*-] (.*(?:\n(?![#+*-]).+)?))/g;
	const matches = [...text.matchAll(regex)];

	// Clean matches
	const result = matches.reduce((acc, curr) => {
		// remove zero-width character
		const [title, item] = curr.slice(1);
		// check for correct heading
		if (title.toLowerCase() === heading.toLowerCase()) {
			acc.push(item);
		}
		return acc;
	}, []);

	return result;
}

/**
 * Returns the chosen option in the 'Chosen option' line.
 * @param line The line from which the chosen option should be extracted
 */
function getChosenOptionFromLine(line: string): string {
	if (!/^Chosen option: /i.test(line)) {
		return "";
	}
	const indexOfFirstQuote = line.indexOf('"', 0);
	const indexOfSecondQuote = line.indexOf('"', indexOfFirstQuote + 1);
	return line.substring(indexOfFirstQuote + 1, indexOfSecondQuote);
}

/**
 * Returns the index of the first header or subheader line in an array (i.e., a line that starts with the '#' symbol)
 * of strings that represent the text lines of a text document. Returns -1 if there is no line that starts with '#'.
 * @param lines A string array of text lines
 */
function getIndexOfFirstHeaderLine(lines: string[]) {
	return lines.findIndex((line) => {
		return line.startsWith("#", 0);
	});
}
