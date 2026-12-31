import { Redirect } from 'expo-router';

// The "+" of the tab bar is a button, not a screen: the layout stops it from being selected. A direct link lands on the home tab.
export default function AddRoute() {
  return <Redirect href="/" />;
}
