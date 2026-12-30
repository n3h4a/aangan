import { createContext, useContext } from "react";
import { translator } from "../locales";

// Controls shared across features use the same language as the active view.
export const Language = createContext(translator(false));
export const useCopy = () => useContext(Language);
