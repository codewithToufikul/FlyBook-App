import { createNativeStackNavigator } from '@react-navigation/native-stack';
import OnindoLibrary from '../../screens/LibraryScreens/OnindoLibrary';
import AddOnindoBook from '../../screens/LibraryScreens/AddOnindoBook';
import BreachOfContract from '../../screens/LibraryScreens/BreachOfContract';
import BookConditionCameraScreen from '../../screens/LibraryScreens/BookConditionCameraScreen';
import UserLibrary from '../../screens/LibraryScreens/UserLibrary';

const Stack = createNativeStackNavigator();

export default function OnindoStack() {
  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}>
      <Stack.Screen name="OnindoLibraryHome" component={OnindoLibrary} />
      <Stack.Screen name="AddOnindoBook" component={AddOnindoBook} />
      <Stack.Screen name="BreachOfContract" component={BreachOfContract} />
      <Stack.Screen name="BookConditionCamera" component={BookConditionCameraScreen} />
      <Stack.Screen name="UserLibrary" component={UserLibrary} />
    </Stack.Navigator>
  );
}
