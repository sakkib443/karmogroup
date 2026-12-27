import { configureStore, combineReducers } from '@reduxjs/toolkit';
import {
    cartReducer,
    authReducer,
    wishlistReducer,
    themeReducer,
    productReducer,
    uiReducer,
    savedForLaterReducer
} from './slices';

import { setupListeners } from '@reduxjs/toolkit/query';
import { baseApi } from './api/baseApi';
import { accountMiddleware } from './accountMiddleware';
import { marketingMiddleware } from './marketingMiddleware';

const rootReducer = combineReducers({
    [baseApi.reducerPath]: baseApi.reducer,
    cart: cartReducer,
    auth: authReducer,
    wishlist: wishlistReducer,
    theme: themeReducer,
    products: productReducer,
    ui: uiReducer,
    savedForLater: savedForLaterReducer,
});

export const store = configureStore({
    reducer: rootReducer,
    middleware: (getDefaultMiddleware) =>
        getDefaultMiddleware({
            serializableCheck: false,
        }).concat(baseApi.middleware, accountMiddleware, marketingMiddleware),
    devTools: process.env.NODE_ENV !== 'production',
});


// Lets a query with `skipPollingIfUnfocused` rest while its browser tab is hidden.
setupListeners(store.dispatch);

// Infer types from store
export type RootState = ReturnType<typeof store.getState>;
export type AppDispatch = typeof store.dispatch;
