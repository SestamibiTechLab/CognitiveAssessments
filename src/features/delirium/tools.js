import * as WebBrowser from "expo-web-browser";
import { Alert } from "react-native";

// Link-out only. Nothing from these instruments is stored or reproduced in the app.
export const DELIRIUM_TOOLS = [
  {
    id: "cam",
    name: "CAM",
    description: "Confusion Assessment Method (short form), a four-feature delirium assessment",
    url: "https://americandeliriumsociety.org/Confusion-Assessment-Method-(CAM-short)",
  },
  {
    id: "3d-cam",
    name: "3D-CAM",
    description: "3-Minute Diagnostic Interview for CAM-defined Delirium",
    url: "https://americandeliriumsociety.org/3D-CAM",
  },
  {
    id: "ub-cam",
    name: "UB-CAM",
    description: "Ultra-Brief Confusion Assessment Method",
    url: "https://deliriumnetwork.org/measurement/ub-cam/",
  },
  {
    id: "4at",
    name: "4AT",
    description: "Rapid screening test for delirium and cognitive impairment",
    url: "https://the4at.com",
  },
  {
    id: "dts",
    name: "DTS",
    description: "Delirium Triage Screen, a brief screen for emergency department patients",
    url: "https://eddelirium.org/delirium-assessment/dts/",
  },
  {
    id: "bcam",
    name: "bCAM",
    description: "Brief Confusion Assessment Method, for emergency department patients",
    url: "https://eddelirium.org/delirium-assessment/bcam/",
  },
];

export async function openDeliriumTool(url) {
  try {
    await WebBrowser.openBrowserAsync(url);
  } catch (error) {
    Alert.alert("Could not open link", "The page could not be opened. Please check your connection and try again.");
  }
}
