"use client";
/**
 * Promptuary icon wrapper over IconPark (@icon-park/react, Apache-2.0).
 * Source: https://iconpark.oceanengine.com/home. Components import icons from
 * "@/icons" only, never from the icon library.
 *
 * Size picks the style (brand rule): 16px and larger are multi-colour; smaller
 * icons are two-tone on light themes and filled on dark ones. The slot colours
 * (#0a0b01–04) map to --ip-* tokens in styles/promptuary.css.
 */
import { createContext, createElement, useContext } from "react";
import type { ComponentType, CSSProperties, ReactElement } from "react";
import {
  Application as ParkApplication,
  ArrowRightUp as ParkArrowRightUp,
  BookOpen as ParkBookOpen,
  Brain as ParkBrain,
  BranchOne as ParkBranch,
  Caution as ParkCaution,
  Check as ParkCheck,
  CheckOne as ParkCheckOne,
  Close as ParkClose,
  CloseOne as ParkCloseOne,
  Code as ParkCode,
  Column as ParkColumn,
  Command as ParkCommand,
  Computer as ParkComputer,
  Contrast as ParkContrast,
  Copy as ParkCopy,
  Data as ParkData,
  Edit as ParkEdit,
  FolderSuccess as ParkFolderSync,
  Refresh as ParkRefresh,
  DatabaseSetting as ParkDatabaseSetting,
  Delete as ParkDelete,
  Down as ParkDown,
  Download as ParkDownload,
  Experiment as ParkExperiment,
  FileText as ParkFileText,
  FolderClose as ParkFolder,
  Github as ParkGithub,
  GridFour as ParkGridFour,
  HamburgerButton as ParkHamburger,
  Help as ParkHelp,
  History as ParkHistory,
  Home as ParkHome,
  Info as ParkInfo,
  Keyboard as ParkKeyboard,
  Left as ParkLeft,
  Lightning as ParkLightning,
  LinkOne as ParkLink,
  ListCheckbox as ParkListCheckbox,
  ListTwo as ParkListTwo,
  Lock as ParkLock,
  Magic as ParkMagic,
  MenuFold as ParkMenuFold,
  MessageOne as ParkMessage,
  Moon as ParkMoon,
  More as ParkMore,
  NetworkTree as ParkNetworkTree,
  Notepad as ParkNotepad,
  Plan as ParkPlan,
  CollectionFiles as ParkCollectionFiles,
  Plus as ParkPlus,
  PreviewOpen as ParkPreviewOpen,
  Right as ParkRight,
  Robot as ParkRobot,
  Search as ParkSearch,
  SettingTwo as ParkSettingTwo,
  Shield as ParkShield,
  SourceCode as ParkSourceCode,
  Star as ParkStar,
  Sun as ParkSun,
  Tag as ParkTag,
  Platte as ParkPlatte,
  Terminal as ParkTerminal,
  Toolkit as ParkToolkit,
  Undo as ParkUndo,
  Upload as ParkUpload,
  Write as ParkWrite,
  SettingConfig as ParkSettingConfig,
} from "@icon-park/react";

const SLOTS = ["#0a0b01", "#0a0b02", "#0a0b03", "#0a0b04"];
export const LARGE_ICON = 16;
/** "two-tone" on light themes, "filled" on dark ones. The app shell provides it from the theme. */
export const IconStyleContext = createContext<"two-tone" | "filled">("two-tone");

export type IconProps = {
  size?: number;
  strokeWidth?: number;
  className?: string;
  style?: CSSProperties;
  /** Force a style; otherwise the size and theme pick it. */
  variant?: "outline" | "two-tone" | "filled" | "multi-color";
  "aria-label"?: string;
};
export type Icon = (props: IconProps) => ReactElement;

function make(ParkIcon: ComponentType<Record<string, unknown>>, name: string): Icon {
  function IconComponent({ size = 16, strokeWidth, variant, className, style, ...rest }: IconProps) {
    const small = useContext(IconStyleContext);
    const theme = variant ?? (size >= LARGE_ICON ? "multi-color" : small);
    const label = rest["aria-label"];
    return createElement(ParkIcon, {
      theme,
      size,
      fill: SLOTS,
      strokeWidth: strokeWidth ?? 4,
      className: ["ip", `ip-${theme}`, className].filter(Boolean).join(" "),
      style,
      "aria-hidden": label ? undefined : true,
      ...(label ? { "aria-label": label, role: "img" } : {}),
    });
  }
  IconComponent.displayName = `Icon(${name})`;
  return IconComponent;
}

const p = (c: unknown) => c as ComponentType<Record<string, unknown>>;

// Fixed brand meanings: Sparkles = AI, Lock = private / on-device, Trash = delete, Settings = settings.
export const ExternalLink = make(p(ParkArrowRightUp), "ExternalLink");
export const Bundle = make(p(ParkCollectionFiles), "Bundle");
export const App = make(p(ParkApplication), "App");
export const Storage = make(p(ParkDatabaseSetting), "Storage");
export const Appearance = make(p(ParkPlatte), "Appearance");
export const Book = make(p(ParkBookOpen), "Book");
export const Brain = make(p(ParkBrain), "Brain");
export const Branch = make(p(ParkBranch), "Branch");
export const Warning = make(p(ParkCaution), "Warning");
export const Check = make(p(ParkCheck), "Check");
export const CheckCircle = make(p(ParkCheckOne), "CheckCircle");
export const X = make(p(ParkClose), "X");
export const XCircle = make(p(ParkCloseOne), "XCircle");
export const Code = make(p(ParkCode), "Code");
export const Columns = make(p(ParkColumn), "Columns");
export const LayoutGrid = make(p(ParkGridFour), "LayoutGrid");
export const List = make(p(ParkListTwo), "List");
export const PanelLeft = make(p(ParkMenuFold), "PanelLeft");
export const Command = make(p(ParkCommand), "Command");
export const Monitor = make(p(ParkComputer), "Monitor");
export const Contrast = make(p(ParkContrast), "Contrast");
export const Copy = make(p(ParkCopy), "Copy");
export const Data = make(p(ParkData), "Data");
export const Trash = make(p(ParkDelete), "Trash");
export const ChevronDown = make(p(ParkDown), "ChevronDown");
export const Download = make(p(ParkDownload), "Download");
export const Experiment = make(p(ParkExperiment), "Experiment");
export const File = make(p(ParkFileText), "File");
export const Github = make(p(ParkGithub), "Github");
export const Menu = make(p(ParkHamburger), "Menu");
export const Help = make(p(ParkHelp), "Help");
export const History = make(p(ParkHistory), "History");
export const Home = make(p(ParkHome), "Home");
export const Info = make(p(ParkInfo), "Info");
export const Keyboard = make(p(ParkKeyboard), "Keyboard");
export const ChevronLeft = make(p(ParkLeft), "ChevronLeft");
export const Zap = make(p(ParkLightning), "Zap");
export const Link = make(p(ParkLink), "Link");
export const Checklist = make(p(ParkListCheckbox), "Checklist");
export const Lock = make(p(ParkLock), "Lock");
export const Sparkles = make(p(ParkMagic), "Sparkles");
export const Message = make(p(ParkMessage), "Message");
export const Moon = make(p(ParkMoon), "Moon");
export const More = make(p(ParkMore), "More");
export const Network = make(p(ParkNetworkTree), "Network");
export const Notes = make(p(ParkNotepad), "Notes");
export const Plus = make(p(ParkPlus), "Plus");
export const Pencil = make(p(ParkEdit), "Pencil");
export const Folder = make(p(ParkFolder), "Folder");
export const FolderSync = make(p(ParkFolderSync), "FolderSync");
export const Refresh = make(p(ParkRefresh), "Refresh");
export const Plan = make(p(ParkPlan), "Plan");
export const Eye = make(p(ParkPreviewOpen), "Eye");
export const ChevronRight = make(p(ParkRight), "ChevronRight");
export const Robot = make(p(ParkRobot), "Robot");
export const Search = make(p(ParkSearch), "Search");
export const Settings = make(p(ParkSettingTwo), "Settings");
export const Shield = make(p(ParkShield), "Shield");
export const SourceCode = make(p(ParkSourceCode), "SourceCode");
export const Star = make(p(ParkStar), "Star");
export const Sun = make(p(ParkSun), "Sun");
export const Tag = make(p(ParkTag), "Tag");
export const Terminal = make(p(ParkTerminal), "Terminal");
export const Toolkit = make(p(ParkToolkit), "Toolkit");
export const Undo = make(p(ParkUndo), "Undo");
export const Upload = make(p(ParkUpload), "Upload");
export const Write = make(p(ParkWrite), "Write");
export const Sliders = make(p(ParkSettingConfig), "Sliders");

/** Icons named in config/resources.json (see ICON_NAMES in lib/schema.ts). */
const BY_NAME: Record<string, Icon> = {
  message: Message, toolkit: Toolkit, terminal: Terminal, branch: Branch, experiment: Experiment,
  code: Code, network: Network, robot: Robot, plan: Plan, write: Write, data: Data, settings: Sliders,
  search: Search, command: Command, brain: Brain, lightning: Zap, checklist: Checklist, shield: Shield,
};

export function iconByName(name: string): Icon {
  return BY_NAME[name] ?? File;
}

/** Renders a config icon by name, e.g. <NamedIcon name="robot" size={16} />. */
export function NamedIcon({ name, ...props }: IconProps & { name: string }) {
  return createElement(iconByName(name), props);
}
