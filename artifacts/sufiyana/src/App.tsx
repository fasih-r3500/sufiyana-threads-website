import { Switch, Route, Router as WouterRouter } from "wouter";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { HelmetProvider } from "react-helmet-async";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import NotFound from "@/pages/not-found";
import Navbar from "@/components/Navbar/Navbar";
import Footer from "@/components/Footer/Footer";
import HomePage from "@/pages/Home";
import ShopPage from "@/pages/Shop";
import CartPage from "@/pages/Cart";
import AccountPage from "@/pages/Account";
import ContactPage from "@/pages/Contact";
import CollectionDetail from "@/pages/CollectionDetail/CollectionDetail";
import ProductDetail from "@/pages/ProductDetail/ProductDetail";

const queryClient = new QueryClient();

function Router() {
  return (
    <Switch>
      <Route path="/" component={HomePage} />
      <Route path="/shop" component={ShopPage} />
      <Route path="/cart" component={CartPage} />
      <Route path="/account" component={AccountPage} />
      <Route path="/contact" component={ContactPage} />
      <Route path="/:collection_id/:id" component={ProductDetail} />
      <Route path="/:collection_id" component={CollectionDetail} />
      <Route component={NotFound} />
    </Switch>
  );
}

function App() {
  return (
    <HelmetProvider>
      <QueryClientProvider client={queryClient}>
        <TooltipProvider>
          <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, "")}>
            <Navbar />
            <Router />
            <Footer />
          </WouterRouter>
          <Toaster />
        </TooltipProvider>
      </QueryClientProvider>
    </HelmetProvider>
  );
}

export default App;
