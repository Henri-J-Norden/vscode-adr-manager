import * as vscode from "vscode";
import { INVALID_TITLE_CHARACTERS_MESSAGE } from "../plugins/utils";

/**
 * A collection of predefined diagnostic objects where the ranges have yet to be defined when
 * adding them to a DiagnosticCollection.
 */
export const allDiagnostics = {
	headerNotInTitleCase: (startLine: number, startCharacter: number, endLine: number, endCharacter: number) => {
		return {
			severity: vscode.DiagnosticSeverity.Warning,
			message: "Header is not written in title case.",
			code: "madr-header-not-in-title-case",
			source: "ADR Manager",
			range: new vscode.Range(startLine, startCharacter, endLine, endCharacter),
		};
	},
	title: {
		missing: (startLine: number, startCharacter: number, endLine: number, endCharacter: number) => {
			return {
				severity: vscode.DiagnosticSeverity.Error,
				message: "ADR does not have a title header.",
				code: "madr-no-title-header",
				source: "ADR Manager",
				range: new vscode.Range(startLine, startCharacter, endLine, endCharacter),
			};
		},
		invalidCharacters: (startLine: number, startCharacter: number, endLine: number, endCharacter: number) => {
			return {
				severity: vscode.DiagnosticSeverity.Error,
				message: INVALID_TITLE_CHARACTERS_MESSAGE,
				code: "madr-title-invalid-characters",
				source: "ADR Manager",
				range: new vscode.Range(startLine, startCharacter, endLine, endCharacter),
			};
		},
		filenameMismatch: (startLine: number, startCharacter: number, endLine: number, endCharacter: number, expectedFileName: string) => {
			return {
				severity: vscode.DiagnosticSeverity.Warning,
				message: `File name does not match the ADR title. Rename the file to "${expectedFileName}" (or save it through the ADR Manager GUI).`,
				code: "madr-filename-title-mismatch",
				source: "ADR Manager",
				range: new vscode.Range(startLine, startCharacter, endLine, endCharacter),
			};
		},
	},
	contextAndProblemStatement: {
		missing: (startLine: number, startCharacter: number, endLine: number, endCharacter: number) => {
			return {
				severity: vscode.DiagnosticSeverity.Warning,
				message: "ADR does not have a '## Context and Problem Statement' subheader.",
				code: "madr-no-context-and-problem-statement-subheader",
				source: "ADR Manager",
				range: new vscode.Range(startLine, startCharacter, endLine, endCharacter),
			};
		},
		empty: (startLine: number, startCharacter: number, endLine: number, endCharacter: number) => {
			return {
				severity: vscode.DiagnosticSeverity.Warning,
				message: "The section 'Context and Problem Statement' is empty.",
				code: "madr-no-context-and-problem-statement-value",
				source: "ADR Manager",
				range: new vscode.Range(startLine, startCharacter, endLine, endCharacter),
			};
		},
	},
	consideredOptions: {
		missing: (startLine: number, startCharacter: number, endLine: number, endCharacter: number) => {
			return {
				severity: vscode.DiagnosticSeverity.Warning,
				message: "ADR does not have a '## Considered Options' subheader.",
				code: "madr-no-considered-options-subheader",
				source: "ADR Manager",
				range: new vscode.Range(startLine, startCharacter, endLine, endCharacter),
			};
		},
		empty: (startLine: number, startCharacter: number, endLine: number, endCharacter: number) => {
			return {
				severity: vscode.DiagnosticSeverity.Warning,
				message: "The section 'Considered Options' is empty.",
				code: "madr-no-considered-options-value",
				source: "ADR Manager",
				range: new vscode.Range(startLine, startCharacter, endLine, endCharacter),
			};
		},
	},
	decisionOutcome: {
		missing: (startLine: number, startCharacter: number, endLine: number, endCharacter: number) => {
			return {
				severity: vscode.DiagnosticSeverity.Warning,
				message: "ADR does not have a '## Decision Outcome' subheader.",
				code: "madr-no-decision-outcome-subheader",
				source: "ADR Manager",
				range: new vscode.Range(startLine, startCharacter, endLine, endCharacter),
			};
		},
		empty: (startLine: number, startCharacter: number, endLine: number, endCharacter: number) => {
			return {
				severity: vscode.DiagnosticSeverity.Warning,
				message: "The section 'Decision Outcome' is empty.",
				code: "madr-no-decision-outcome-value",
				source: "ADR Manager",
				range: new vscode.Range(startLine, startCharacter, endLine, endCharacter),
			};
		},
	},
	chosenOption: {
		missing: (startLine: number, startCharacter: number, endLine: number, endCharacter: number) => {
			return {
				severity: vscode.DiagnosticSeverity.Error,
				message: "The 'Decision Outcome' section does not have a 'Chosen option: ...' line.",
				code: "madr-no-chosen-option",
				source: "ADR Manager",
				range: new vscode.Range(startLine, startCharacter, endLine, endCharacter),
			};
		},
	},
	explanation: {
		missing: (startLine: number, startCharacter: number, endLine: number, endCharacter: number) => {
			return {
				severity: vscode.DiagnosticSeverity.Error,
				message: "The chosen option does not have an explanation. (Expected: 'Chosen option: ..., because ...')",
				code: "madr-no-explanation",
				source: "ADR Manager",
				range: new vscode.Range(startLine, startCharacter, endLine, endCharacter),
			};
		},
	},
	prosAndConsSubsectionNotInConsideredOptions: (startLine: number, startCharacter: number, endLine: number, endCharacter: number) => {
		return {
			severity: vscode.DiagnosticSeverity.Error,
			message: "This option is not listed in 'Considered Options'.",
			code: "madr-pros-and-cons-subsection-not-in-considered-options",
			source: "ADR Manager",
			range: new vscode.Range(startLine, startCharacter, endLine, endCharacter),
		};
	},
	consideredOptionNotInProsAndCons: (startLine: number, startCharacter: number, endLine: number, endCharacter: number) => {
		return {
			severity: vscode.DiagnosticSeverity.Warning,
			message: "This option does not have a subsection under 'Pros and Cons of the Options'.",
			code: "madr-considered-option-not-in-pros-and-cons",
			source: "ADR Manager",
			range: new vscode.Range(startLine, startCharacter, endLine, endCharacter),
		};
	},
};
