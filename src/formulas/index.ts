/**
 * The generators' formulas, in math.js (mathjs.org): a formula is a declaration (declaration.ts) and
 * math.js lines, the last one giving colour n (compile.ts), calling the library's functions
 * (functions.ts) and those the app brings (native/).
 */
export { compileFormula, type Compiled, type RunInput } from "./compile.ts";
export {
  bodyOf,
  declarationOf,
  declared,
  paramValue,
  writeDeclaration,
  type Declaration,
  type ParamDecl,
  type ParamValue,
  type SeedDecl,
} from "./declaration.ts";
export { bindFunctions, compileFunction, describeFunction, NO_FUNCTIONS, type Functions, type LibraryFunction } from "./functions.ts";
export { COUNT } from "./math.ts";
