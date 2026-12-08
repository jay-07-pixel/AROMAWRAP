import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { User, Package, Heart, Clock, LogOut, Mail, Lock, MapPin, Phone, CreditCard, Truck, Calendar } from "lucide-react";
import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "@/hooks/use-toast";
import { useWishlist } from "@/context/WishlistContext";
import { motion } from "framer-motion";
import { OrderSkeleton } from "@/components/OrderSkeleton";
import { useAuth } from "@/context/AuthContext";
import { signIn, signInWithGoogle, signUp, logout, updateUserProfile, addAddress, isAdminUser } from "@/services/authService";
import { ApiError } from "@/lib/api";
import { subscribeToUserOrders } from "@/services/orderService";
import { AuthDivider, GoogleSignInButton } from "@/components/GoogleSignInButton";
import {
  getOrderTrackingUrl,
  OrderShipmentDetails,
} from "@/components/OrderShipmentDetails";

/** UPI online flow: messages while admin has not decided yet, or after approve / reject */
const OrderUPIPaymentNotice = ({ order }: { order: any }) => {
  if (order.paymentMethod !== "online" || !order.onlinePaymentReview) return null;
  if (order.onlinePaymentReview === "pending") {
    return (
      <div className="mb-3 rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-950">
        <p>You said you paid via UPI. The store is verifying your payment. You will see an update here soon.</p>
        {order.upiTransactionRef ? (
          <p className="mt-1 font-mono text-xs">UTR: {order.upiTransactionRef}</p>
        ) : null}
      </div>
    );
  }
  if (order.onlinePaymentReview === "approved") {
    return (
      <div className="mb-3 rounded-md border border-green-200 bg-green-50 px-3 py-2 text-sm text-green-900">
        Payment confirmed. Your order is placed and will be processed.
      </div>
    );
  }
  if (order.onlinePaymentReview === "rejected") {
    return (
      <div className="mb-3 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-900">
        <p className="font-medium">Payment could not be verified</p>
        {order.paymentRejectionReason ? (
          <p className="mt-1">{order.paymentRejectionReason}</p>
        ) : null}
      </div>
    );
  }
  return null;
};

/** Admin note when an order is held as pending */
const OrderPendingReasonNotice = ({ order }: { order: any }) => {
  if (order.status !== "pending" || !order.statusReason) return null;
  return (
    <div className="mb-3 rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-950">
      <p className="font-medium">Order update</p>
      <p className="mt-1">{order.statusReason}</p>
    </div>
  );
};

const AccountPage = () => {
  const navigate = useNavigate();
  const { items: wishlistItems } = useWishlist();
  const { user, userProfile, loading } = useAuth();
  const [orders, setOrders] = useState<any[]>([]);
  const [isLoadingOrders, setIsLoadingOrders] = useState(true);
  const [isLoggingIn, setIsLoggingIn] = useState(false);

  // Login/Signup form states
  const [loginEmail, setLoginEmail] = useState("");
  const [loginPassword, setLoginPassword] = useState("");
  const [signupName, setSignupName] = useState("");
  const [signupEmail, setSignupEmail] = useState("");
  const [signupPassword, setSignupPassword] = useState("");
  const [signupConfirmPassword, setSignupConfirmPassword] = useState("");

  // Profile form states
  const [profileName, setProfileName] = useState("");
  const [profilePhone, setProfilePhone] = useState("");
  const [isSavingProfile, setIsSavingProfile] = useState(false);

  // Address form states
  const [addressStreet, setAddressStreet] = useState("");
  const [addressCity, setAddressCity] = useState("");
  const [addressState, setAddressState] = useState("");
  const [addressPincode, setAddressPincode] = useState("");
  const [isSavingAddress, setIsSavingAddress] = useState(false);
  const [accountTab, setAccountTab] = useState("profile");
  const [showCompleteProfile, setShowCompleteProfile] = useState(false);

  useEffect(() => {
    // Load user orders when logged in and subscribe to real-time updates
    if (user && !loading) {
      setIsLoadingOrders(true);
      
      // Subscribe to real-time updates
      const unsubscribe = subscribeToUserOrders(user.uid, (orders) => {
        setOrders(orders);
        setIsLoadingOrders(false);
      });

      // Cleanup subscription on unmount
      return () => {
        unsubscribe();
      };
    } else {
      setOrders([]);
      setIsLoadingOrders(false);
    }
  }, [user, loading]);

  // Populate form fields when user profile loads
  useEffect(() => {
    if (userProfile) {
      setProfileName(userProfile.displayName || "");
      setProfilePhone(userProfile.phone || "");
      
      // Load default address if exists
      if (userProfile.addresses && userProfile.addresses.length > 0) {
        const defaultAddress = userProfile.addresses.find(addr => addr.isDefault) || userProfile.addresses[0];
        setAddressStreet(defaultAddress.address || "");
        setAddressCity(defaultAddress.city || "");
        setAddressState(defaultAddress.state || "");
        setAddressPincode(defaultAddress.pincode || "");
      }

      const incomplete =
        !userProfile.phone?.trim() ||
        !userProfile.addresses ||
        userProfile.addresses.length === 0;
      if (incomplete) {
        setShowCompleteProfile(true);
      }
    }
  }, [userProfile]);

  const handleGoogleCredential = async (credential: string) => {
    setIsLoggingIn(true);
    try {
      const { profile, isNewUser, needsProfileDetails } = await signInWithGoogle(credential);

      if (isAdminUser(profile.email, profile)) {
        toast({
          title: "Welcome Admin!",
          description: "Redirecting to admin dashboard...",
        });
        navigate("/admin");
        return;
      }

      toast({
        title: isNewUser ? "Account Created!" : "Login Successful!",
        description: needsProfileDetails
          ? "Name and email are saved from Google. Please add your phone and address."
          : "Welcome back to AromaWrap",
      });

      if (needsProfileDetails) {
        setShowCompleteProfile(true);
        setAccountTab("profile");
      }
    } catch (error: unknown) {
      console.error("Google sign-in error:", error);
      toast({
        title: "Google Sign-In Failed",
        description:
          error instanceof Error
            ? error.message
            : "Could not sign in with Google. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!loginEmail || !loginPassword) {
      toast({
        title: "Error",
        description: "Please fill in all fields",
        variant: "destructive",
      });
      return;
    }

    setIsLoggingIn(true);

    try {
      const profile = await signIn(loginEmail, loginPassword);

      if (isAdminUser(profile.email, profile)) {
        toast({
          title: "Welcome Admin! 👑",
          description: "Redirecting to admin dashboard...",
        });
        navigate("/admin");
      } else {
        toast({
          title: "Login Successful! 🎉",
          description: "Welcome back to AromaWrap",
        });
      }
    } catch (error: unknown) {
      console.error("Login error:", error);
      toast({
        title: "Login Failed",
        description:
          error instanceof Error
            ? error.message
            : "Invalid email or password. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleSignup = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!signupName || !signupEmail || !signupPassword || !signupConfirmPassword) {
      toast({
        title: "Error",
        description: "Please fill in all fields",
        variant: "destructive",
      });
      return;
    }

    if (signupPassword !== signupConfirmPassword) {
      toast({
        title: "Error",
        description: "Passwords do not match",
        variant: "destructive",
      });
      return;
    }

    if (signupPassword.length < 8) {
      toast({
        title: "Error",
        description: "Password must be at least 8 characters",
        variant: "destructive",
      });
      return;
    }

    setIsLoggingIn(true);

    try {
      // Create account via Express API
      await signUp(signupEmail, signupPassword, signupName);
    
    toast({
      title: "Account Created! 🎉",
      description: "Welcome to AromaWrap",
    });

      // Clear form
      setSignupName("");
      setSignupEmail("");
      setSignupPassword("");
      setSignupConfirmPassword("");
    } catch (error: unknown) {
      console.error("Signup error:", error);
      let errorMessage = "Failed to create account. Please try again.";

      if (error instanceof ApiError) {
        if (error.statusCode === 409) {
          errorMessage = "This email is already registered. Please login instead.";
        } else {
          errorMessage = error.message;
        }
      } else if (error instanceof Error) {
        errorMessage = error.message;
      }

      toast({
        title: "Signup Failed",
        description: errorMessage,
        variant: "destructive",
      });
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleLogout = async () => {
    try {
      await logout();
    
    toast({
      title: "Logged Out",
      description: "You have been successfully logged out",
    });

      navigate("/");
    } catch (error) {
      console.error("Logout error:", error);
      toast({
        title: "Error",
        description: "Failed to logout. Please try again.",
        variant: "destructive",
      });
    }
  };

  const handleSaveProfile = async () => {
    if (!user) return;

    if (!profileName.trim()) {
      toast({
        title: "Error",
        description: "Please enter your name",
        variant: "destructive",
      });
      return;
    }

    setIsSavingProfile(true);

    try {
      await updateUserProfile(user.uid, {
        displayName: profileName.trim(),
        phone: profilePhone.trim() || undefined,
      });

      toast({
        title: "Profile Updated! ✅",
        description: "Your personal information has been saved",
      });
      if (profilePhone.trim() && userProfile?.addresses?.length) {
        setShowCompleteProfile(false);
      }
    } catch (error) {
      console.error("Error saving profile:", error);
      toast({
        title: "Error",
        description: "Failed to save profile. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsSavingProfile(false);
    }
  };

  const handleSaveAddress = async () => {
    if (!user) return;

    const phone = profilePhone.trim() || userProfile?.phone?.trim() || "";

    if (!addressStreet.trim() || !addressCity.trim() || !addressState.trim() || !addressPincode.trim()) {
      toast({
        title: "Error",
        description: "Please fill in all address fields",
        variant: "destructive",
      });
      return;
    }

    if (!phone) {
      toast({
        title: "Error",
        description: "Please add your phone number in Personal Information first",
        variant: "destructive",
      });
      return;
    }

    setIsSavingAddress(true);

    try {
      const newAddress = {
        name: profileName || userProfile?.displayName || user.email?.split("@")[0] || "",
        phone,
        address: addressStreet.trim(),
        city: addressCity.trim(),
        state: addressState.trim(),
        pincode: addressPincode.trim(),
        isDefault: true,
      };

      await addAddress(user.uid, newAddress);

      toast({
        title: "Address Saved! ✅",
        description: "Your shipping address has been updated",
      });
      if (profilePhone.trim() || userProfile?.phone) {
        setShowCompleteProfile(false);
      }
    } catch (error) {
      console.error("Error saving address:", error);
      toast({
        title: "Error",
        description: "Failed to save address. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsSavingAddress(false);
    }
  };

  // Show loading while checking auth state
  if (loading) {
    return (
      <div className="min-h-screen flex flex-col">
        <Header />
        <div className="flex-1 flex items-center justify-center">
          <div className="text-center">
            <div className="animate-spin h-12 w-12 border-4 border-primary border-t-transparent rounded-full mx-auto mb-4"></div>
            <p className="text-muted-foreground">Loading...</p>
          </div>
        </div>
        <Footer />
      </div>
    );
  }

  // If not logged in, show login/signup form
  if (!user) {
    return (
      <div className="min-h-screen flex flex-col bg-gray-50">
        <Header />

        <main className="flex-1 flex items-center justify-center py-8 sm:py-12 px-3 sm:px-4 overflow-x-hidden">
          <div className="w-full max-w-md sm:max-w-lg">
            <Tabs defaultValue="login" className="space-y-4 sm:space-y-6">
              <TabsList className="grid w-full grid-cols-2 h-11">
                <TabsTrigger value="login" className="text-sm sm:text-base">Login</TabsTrigger>
                <TabsTrigger value="signup" className="text-sm sm:text-base">Sign Up</TabsTrigger>
              </TabsList>

              {/* Login Form */}
              <TabsContent value="login">
                <Card>
                  <CardHeader className="text-center">
                    <CardTitle className="text-2xl text-[#DC143C]">Welcome Back!</CardTitle>
                    <CardDescription>
                      Login to your account to continue shopping
                    </CardDescription>
                  </CardHeader>
                  <form onSubmit={handleLogin}>
                    <CardContent className="space-y-4">
                      <div className="space-y-2">
                        <Label htmlFor="login-email" className="flex items-center gap-2">
                          <Mail className="h-4 w-4 text-[#DC143C]" />
                          Email Address
                        </Label>
                        <Input
                          id="login-email"
                          type="email"
                          placeholder="your.email@example.com"
                          value={loginEmail}
                          onChange={(e) => setLoginEmail(e.target.value)}
                          required
                          className="border-2 focus:border-[#DC143C]"
                        />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="login-password" className="flex items-center gap-2">
                          <Lock className="h-4 w-4 text-[#DC143C]" />
                          Password
                        </Label>
                        <Input
                          id="login-password"
                          type="password"
                          placeholder="Enter your password"
                          value={loginPassword}
                          onChange={(e) => setLoginPassword(e.target.value)}
                          required
                          className="border-2 focus:border-[#DC143C]"
                        />
                      </div>
                    </CardContent>
                    <CardFooter className="flex flex-col gap-4">
                      <Button 
                        type="submit" 
                        className="w-full bg-[#DC143C] hover:bg-[#801030]"
                        disabled={isLoggingIn}
                      >
                        {isLoggingIn ? "Logging in..." : "Login"}
                      </Button>
                      <AuthDivider />
                      <GoogleSignInButton
                        onCredential={handleGoogleCredential}
                        disabled={isLoggingIn}
                        label="signin_with"
                      />
                      <p className="text-sm text-center text-muted-foreground">
                        Don't have an account?{" "}
                        <button type="button" className="text-[#DC143C] font-semibold hover:underline">
                          Sign up now
                        </button>
                      </p>
                    </CardFooter>
                  </form>
                </Card>
              </TabsContent>

              {/* Signup Form */}
              <TabsContent value="signup">
                <Card>
                  <CardHeader className="text-center">
                    <CardTitle className="text-2xl text-[#DC143C]">Create Account</CardTitle>
                    <CardDescription>
                      Join us and start shopping for natural fragrances
                    </CardDescription>
                  </CardHeader>
                  <form onSubmit={handleSignup}>
                    <CardContent className="space-y-4">
                      <div className="space-y-2">
                        <Label htmlFor="signup-name" className="flex items-center gap-2">
                          <User className="h-4 w-4 text-[#DC143C]" />
                          Full Name
                        </Label>
                        <Input
                          id="signup-name"
                          type="text"
                          placeholder="John Doe"
                          value={signupName}
                          onChange={(e) => setSignupName(e.target.value)}
                          required
                          className="border-2 focus:border-[#DC143C]"
                        />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="signup-email" className="flex items-center gap-2">
                          <Mail className="h-4 w-4 text-[#DC143C]" />
                          Email Address
                        </Label>
                        <Input
                          id="signup-email"
                          type="email"
                          placeholder="your.email@example.com"
                          value={signupEmail}
                          onChange={(e) => setSignupEmail(e.target.value)}
                          required
                          className="border-2 focus:border-[#DC143C]"
                        />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="signup-password" className="flex items-center gap-2">
                          <Lock className="h-4 w-4 text-[#DC143C]" />
                          Password
                        </Label>
                        <Input
                          id="signup-password"
                          type="password"
                          placeholder="Create a password (min 8 characters)"
                          value={signupPassword}
                          onChange={(e) => setSignupPassword(e.target.value)}
                          required
                          minLength={6}
                          className="border-2 focus:border-[#DC143C]"
                        />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="signup-confirm-password" className="flex items-center gap-2">
                          <Lock className="h-4 w-4 text-[#DC143C]" />
                          Confirm Password
                        </Label>
                        <Input
                          id="signup-confirm-password"
                          type="password"
                          placeholder="Confirm your password"
                          value={signupConfirmPassword}
                          onChange={(e) => setSignupConfirmPassword(e.target.value)}
                          required
                          minLength={6}
                          className="border-2 focus:border-[#DC143C]"
                        />
                      </div>
                    </CardContent>
                    <CardFooter className="flex flex-col gap-4">
                      <Button 
                        type="submit" 
                        className="w-full bg-[#DC143C] hover:bg-[#801030]"
                        disabled={isLoggingIn}
                      >
                        {isLoggingIn ? "Creating Account..." : "Create Account"}
                      </Button>
                      <AuthDivider />
                      <GoogleSignInButton
                        onCredential={handleGoogleCredential}
                        disabled={isLoggingIn}
                        label="signup_with"
                      />
                      <p className="text-sm text-center text-muted-foreground">
                        Already have an account?{" "}
                        <button type="button" className="text-[#DC143C] font-semibold hover:underline">
                          Login here
                        </button>
                      </p>
                    </CardFooter>
                  </form>
                </Card>
              </TabsContent>
            </Tabs>
          </div>
        </main>

        <Footer />
      </div>
    );
  }

  // If logged in, show account page
  return (
    <div className="min-h-screen flex flex-col">
      <Header />

      {/* Account Header */}
      <section className="bg-background py-4 sm:py-6 border-b">
        <div className="container mx-auto px-3 sm:px-4">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-3 sm:gap-6 min-w-0">
              <div className="h-14 w-14 sm:h-20 sm:w-20 shrink-0 overflow-hidden rounded-full bg-gradient-to-br from-[#DC143C]/20 to-[#DC143C]/30 flex items-center justify-center">
                {userProfile?.photoURL || user?.photoURL ? (
                  <img
                    src={userProfile?.photoURL || user?.photoURL || ""}
                    alt=""
                    className="h-full w-full object-cover"
                    referrerPolicy="no-referrer"
                  />
                ) : (
                  <User className="h-7 w-7 sm:h-10 sm:w-10 text-[#DC143C]" />
                )}
              </div>
              <div className="min-w-0">
                <h1 className="text-xl sm:text-2xl md:text-3xl font-bold text-[#DC143C] mb-0.5 sm:mb-1 truncate">
                  Welcome, {userProfile?.displayName || user?.email?.split("@")[0]}!
                </h1>
                <p className="text-sm sm:text-base text-muted-foreground truncate">{user?.email}</p>
              </div>
            </div>
            <Button
              variant="outline"
              onClick={handleLogout}
              className="w-full sm:w-auto shrink-0 min-h-[44px] flex items-center justify-center gap-2 border-[#DC143C] text-[#DC143C] hover:bg-[#DC143C] hover:text-white touch-manipulation"
            >
              <LogOut className="h-4 w-4" />
              Logout
            </Button>
          </div>
        </div>
      </section>

      {/* Account Content */}
      <section className="flex-1 py-4 sm:py-8 bg-background">
        <div className="container mx-auto px-3 sm:px-4">
          <Tabs value={accountTab} onValueChange={setAccountTab} className="space-y-4 sm:space-y-6">
            {showCompleteProfile && (
              <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-950">
                <p className="font-medium">Complete your profile for faster checkout</p>
                <p className="mt-1 text-amber-900/90">
                  Google saved your name and email. Add your phone number and shipping address below.
                </p>
              </div>
            )}
            <TabsList className="grid w-full grid-cols-2 sm:grid-cols-4 h-auto gap-1 bg-muted/50 p-1">
              <TabsTrigger
                value="profile"
                className="flex items-center justify-center gap-1.5 sm:gap-2 py-2.5 min-h-[44px] text-xs sm:text-sm whitespace-normal"
              >
                <User className="h-4 w-4 shrink-0" />
                Profile
              </TabsTrigger>
              <TabsTrigger
                value="orders"
                className="flex items-center justify-center gap-1.5 sm:gap-2 py-2.5 min-h-[44px] text-xs sm:text-sm whitespace-normal"
              >
                <Package className="h-4 w-4 shrink-0" />
                Orders
              </TabsTrigger>
              <TabsTrigger
                value="wishlist"
                className="flex items-center justify-center gap-1.5 sm:gap-2 py-2.5 min-h-[44px] text-xs sm:text-sm whitespace-normal"
              >
                <Heart className="h-4 w-4 shrink-0" />
                Wishlist
              </TabsTrigger>
              <TabsTrigger
                value="history"
                className="flex items-center justify-center gap-1.5 sm:gap-2 py-2.5 min-h-[44px] text-xs sm:text-sm whitespace-normal"
              >
                <Clock className="h-4 w-4 shrink-0" />
                History
              </TabsTrigger>
            </TabsList>

            {/* Profile Tab */}
            <TabsContent value="profile">
              <div className="grid gap-6 md:grid-cols-2">
                <Card>
                  <CardHeader>
                    <CardTitle>Personal Information</CardTitle>
                    <CardDescription>Update your personal details</CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div className="space-y-2">
                      <Label htmlFor="name">Full Name</Label>
                      <Input 
                        id="name" 
                        placeholder="Enter your name" 
                        value={profileName}
                        onChange={(e) => setProfileName(e.target.value)}
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="email">Email</Label>
                      <Input 
                        id="email" 
                        type="email" 
                        placeholder="Enter your email" 
                        value={user?.email || ""} 
                        disabled 
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="phone">Phone</Label>
                      <Input 
                        id="phone" 
                        placeholder="Enter your phone number"
                        value={profilePhone}
                        onChange={(e) => setProfilePhone(e.target.value)}
                      />
                    </div>
                  </CardContent>
                  <CardFooter>
                    <Button 
                      onClick={handleSaveProfile}
                      disabled={isSavingProfile}
                      className="w-full bg-[#DC143C] hover:bg-[#801030]"
                    >
                      {isSavingProfile ? "Saving..." : "Save Changes"}
                    </Button>
                  </CardFooter>
                </Card>

                <Card>
                  <CardHeader>
                    <CardTitle>Address Information</CardTitle>
                    <CardDescription>Manage your shipping addresses</CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div className="space-y-2">
                      <Label htmlFor="address">Street Address</Label>
                      <Input 
                        id="address" 
                        placeholder="Enter your address"
                        value={addressStreet}
                        onChange={(e) => setAddressStreet(e.target.value)}
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="city">City</Label>
                      <Input 
                        id="city" 
                        placeholder="Enter your city"
                        value={addressCity}
                        onChange={(e) => setAddressCity(e.target.value)}
                      />
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <Label htmlFor="state">State</Label>
                        <Input 
                          id="state" 
                          placeholder="Enter state"
                          value={addressState}
                          onChange={(e) => setAddressState(e.target.value)}
                        />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="pincode">Pincode</Label>
                        <Input 
                          id="pincode" 
                          placeholder="Enter pincode"
                          value={addressPincode}
                          onChange={(e) => setAddressPincode(e.target.value)}
                        />
                      </div>
                    </div>
                  </CardContent>
                  <CardFooter>
                    <Button 
                      onClick={handleSaveAddress}
                      disabled={isSavingAddress}
                      className="w-full bg-[#DC143C] hover:bg-[#801030]"
                    >
                      {isSavingAddress ? "Saving..." : "Update Address"}
                    </Button>
                  </CardFooter>
                </Card>
              </div>
            </TabsContent>

            {/* Orders Tab */}
            <TabsContent value="orders">
              {!user ? (
                <Card>
                  <CardHeader>
                    <CardTitle>Your Orders</CardTitle>
                    <CardDescription>View and track your orders</CardDescription>
                  </CardHeader>
                  <CardContent>
                    <div className="text-center py-12 text-muted-foreground">
                      <Package className="h-12 w-12 mx-auto mb-4 opacity-50" />
                      <h3 className="text-lg font-semibold mb-2">Please Login</h3>
                      <p>You need to be logged in to view your orders.</p>
                      <Button
                        onClick={() => navigate("/account")}
                        className="mt-6 bg-[#DC143C] hover:bg-[#801030]"
                      >
                        Go to Login
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              ) : isLoadingOrders ? (
                <div className="space-y-6">
                  <OrderSkeleton />
                  <OrderSkeleton />
                </div>
              ) : orders.length === 0 ? (
                <Card>
                  <CardHeader>
                    <CardTitle>Your Orders</CardTitle>
                    <CardDescription>View and track your orders</CardDescription>
                  </CardHeader>
                  <CardContent>
                    <div className="text-center py-12 text-muted-foreground">
                      <Package className="h-12 w-12 mx-auto mb-4 opacity-50" />
                      <h3 className="text-lg font-semibold mb-2">No orders yet</h3>
                      <p>When you make your first order, it will appear here.</p>
                      <Button
                        onClick={() => navigate("/")}
                        className="mt-6 bg-[#DC143C] hover:bg-[#801030]"
                      >
                        Start Shopping
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              ) : (
                <div className="space-y-4">
                  {orders.map((order, index) => (
                    <motion.div
                      key={order.id}
                      initial={{ opacity: 0, y: 20 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: index * 0.1 }}
                    >
                      <Card className="border hover:shadow-md transition-shadow">
                        {/* Compact Header */}
                        <CardContent className="p-3 sm:p-4">
                          <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between sm:gap-4 mb-3">
                            <div className="flex-1 min-w-0">
                              <div className="flex flex-wrap items-center gap-x-2 gap-y-1 mb-1">
                                <span className="text-sm font-medium text-muted-foreground">Order placed</span>
                                <span className="text-sm text-muted-foreground">
                                  {order.createdAt 
                                    ? (order.createdAt.toDate 
                                      ? new Date(order.createdAt.toDate()).toLocaleDateString("en-IN", {
                                          day: "numeric",
                                          month: "long",
                                          year: "numeric",
                                        })
                                      : new Date(order.createdAt).toLocaleDateString("en-IN", {
                                          day: "numeric",
                                          month: "long",
                                          year: "numeric",
                                        }))
                                    : "Date not available"}
                                </span>
                              </div>
                              <p className="text-xs text-muted-foreground">Order {order.orderNumber || order.id}</p>
                            </div>
                            <Badge
                              className={`self-start px-3 py-1 text-xs shrink-0 ${
                                order.status === "delivered"
                                  ? "bg-green-100 text-green-800 border-green-200"
                                  : order.status === "processing"
                                  ? "bg-blue-100 text-blue-800 border-blue-200"
                                  : order.status === "shipped"
                                  ? "bg-purple-100 text-purple-800 border-purple-200"
                                  : order.status === "cancelled"
                                  ? "bg-red-100 text-red-800 border-red-200"
                                  : "bg-yellow-100 text-yellow-800 border-yellow-200"
                              }`}
                            >
                              {order.status.charAt(0).toUpperCase() + order.status.slice(1)}
                            </Badge>
                          </div>

                          <OrderPendingReasonNotice order={order} />
                          <OrderUPIPaymentNotice order={order} />
                          <OrderShipmentDetails order={order} />

                          {/* Order Items */}
                          <div className="flex flex-col gap-3 pb-3 border-b">
                            {order.items.map((item: any, idx: number) => (
                              <div key={idx} className="flex items-center gap-3">
                                <img
                                  src={item.image}
                                  alt={item.name}
                                  className="h-16 w-16 sm:h-24 sm:w-24 object-cover rounded border shrink-0"
                                />
                                <div className="flex-1 min-w-0">
                                  <h5 className="font-medium text-sm sm:text-base line-clamp-2 mb-1">
                                    {item.name}
                                  </h5>
                                  <p className="text-xs text-muted-foreground mb-2">
                                    Quantity: {item.quantity}
                                  </p>
                                  <p className="text-sm font-semibold text-[#DC143C]">
                                    ₹{(item.price * item.quantity).toFixed(2)}
                                  </p>
                                </div>
                              </div>
                            ))}
                          </div>

                          {/* Summary */}
                          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between pt-3">
                            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
                              <div>
                                <span className="text-muted-foreground">Total: </span>
                                <span className="font-bold text-[#DC143C]">₹{order.total.toFixed(2)}</span>
                              </div>
                              <Separator orientation="vertical" className="hidden sm:block h-4" />
                              <div className="text-muted-foreground">
                                {order.items.length} {order.items.length === 1 ? "item" : "items"}
                              </div>
                            </div>
                            <div className="flex gap-2 w-full sm:w-auto">
                              <Button
                                variant="outline"
                                size="sm"
                                className="flex-1 sm:flex-none min-h-[40px] text-xs"
                                disabled={!getOrderTrackingUrl(order)}
                                onClick={() => {
                                  const url = getOrderTrackingUrl(order);
                                  if (url) {
                                    window.open(url, "_blank", "noopener,noreferrer");
                                    return;
                                  }
                                  toast({
                                    title: "Tracking not available yet",
                                    description: "We'll add tracking once your parcel is dispatched.",
                                  });
                                }}
                              >
                                <Truck className="h-3 w-3 mr-1" />
                                Track
                              </Button>
                              <Button
                                variant="outline"
                                size="sm"
                                className="flex-1 sm:flex-none min-h-[40px] text-xs border-[#DC143C] text-[#DC143C] hover:bg-[#DC143C] hover:text-white"
                                onClick={() => {
                                  // Add reorder functionality
                                  toast({
                                    title: "Reorder",
                                    description: "Adding items to cart...",
                                  });
                                }}
                              >
                                Reorder
                              </Button>
                            </div>
                          </div>
                        </CardContent>
                      </Card>
                    </motion.div>
                  ))}
                </div>
              )}
            </TabsContent>

            {/* Wishlist Tab */}
            <TabsContent value="wishlist">
              {!user ? (
                <Card>
                  <CardHeader>
                    <CardTitle>Your Wishlist</CardTitle>
                    <CardDescription>Products you've saved for later</CardDescription>
                  </CardHeader>
                  <CardContent>
                    <div className="text-center py-12 text-muted-foreground">
                      <Heart className="h-12 w-12 mx-auto mb-4 opacity-50" />
                      <h3 className="text-lg font-semibold mb-2">Please Login</h3>
                      <p>You need to be logged in to view your wishlist.</p>
                      <Button
                        onClick={() => navigate("/account")}
                        className="mt-6 bg-[#DC143C] hover:bg-[#801030]"
                      >
                        Go to Login
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              ) : wishlistItems.length === 0 ? (
                <Card>
                  <CardHeader>
                    <CardTitle>Your Wishlist</CardTitle>
                    <CardDescription>Products you've saved for later</CardDescription>
                  </CardHeader>
                  <CardContent>
                    <div className="text-center py-12 text-muted-foreground">
                      <Heart className="h-12 w-12 mx-auto mb-4 opacity-50" />
                      <h3 className="text-lg font-semibold mb-2">Your wishlist is empty</h3>
                      <p>Save items you like to your wishlist and they will appear here.</p>
                      <Button
                        onClick={() => navigate("/")}
                        className="mt-6 bg-[#DC143C] hover:bg-[#801030]"
                      >
                        Browse Products
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              ) : (
                <Card>
                  <CardHeader>
                    <CardTitle className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                      <span>Your Wishlist</span>
                      <Badge variant="secondary" className="w-fit">{wishlistItems.length} items</Badge>
                    </CardTitle>
                    <CardDescription>Products you've saved for later</CardDescription>
                  </CardHeader>
                  <CardContent>
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                      {wishlistItems.map((item, index) => (
                        <motion.div
                          key={item.id}
                          initial={{ opacity: 0, scale: 0.9 }}
                          animate={{ opacity: 1, scale: 1 }}
                          transition={{ delay: index * 0.1 }}
                          className="group bg-white rounded-lg border-2 hover:border-[#DC143C] transition-all overflow-hidden"
                        >
                          <div className="relative aspect-square">
                            <img
                              src={item.image}
                              alt={item.name}
                              className="w-full h-full object-cover"
                            />
                            {item.badge && (
                              <Badge className="absolute top-2 right-2 bg-[#DC143C]">
                                {item.badge}
                              </Badge>
                            )}
                          </div>
                          <div className="p-4">
                            <h3 className="font-semibold text-sm line-clamp-2 mb-2">
                              {item.name}
                            </h3>
                            <div className="flex items-center gap-2 mb-3">
                              <span className="text-lg font-bold text-[#DC143C]">
                                ₹{item.price}
                              </span>
                              {item.originalPrice && (
                                <span className="text-sm text-gray-500 line-through">
                                  ₹{item.originalPrice}
                                </span>
                              )}
                            </div>
                            <Button
                              onClick={() => navigate(`/product/${item.productId}`)}
                              className="w-full bg-[#DC143C] hover:bg-[#801030]"
                              size="sm"
                            >
                              View Product
                            </Button>
                          </div>
                        </motion.div>
                      ))}
                    </div>
                  </CardContent>
                </Card>
              )}
            </TabsContent>

            {/* History Tab */}
            <TabsContent value="history">
              {isLoadingOrders ? (
                <div className="space-y-6">
                  <OrderSkeleton />
                  <OrderSkeleton />
                </div>
              ) : orders.length === 0 ? (
                <Card>
                  <CardHeader>
                    <CardTitle>Purchase History</CardTitle>
                    <CardDescription>View your past purchases</CardDescription>
                  </CardHeader>
                  <CardContent>
                    <div className="text-center py-12 text-muted-foreground">
                      <Clock className="h-12 w-12 mx-auto mb-4 opacity-50" />
                      <h3 className="text-lg font-semibold mb-2">No purchase history</h3>
                      <p>Your purchase history will appear here once you complete an order.</p>
                      <Button
                        onClick={() => navigate("/")}
                        className="mt-6 bg-[#DC143C] hover:bg-[#801030]"
                      >
                        Start Shopping
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              ) : (
                <div className="space-y-6">
                  <Card>
                    <CardHeader>
                      <CardTitle className="flex items-center justify-between">
                        <span>Purchase History</span>
                        <Badge variant="secondary">{orders.length} orders</Badge>
                      </CardTitle>
                      <CardDescription>All your past orders</CardDescription>
                    </CardHeader>
                  </Card>
                  {orders.map((order, index) => (
                    <motion.div
                      key={order.id}
                      initial={{ opacity: 0, y: 20 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: index * 0.1 }}
                    >
                      <Card className="overflow-hidden border-2 hover:border-[#DC143C] transition-colors">
                        <CardHeader className="bg-gradient-to-r from-gray-50 to-white">
                          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
                            <div>
                              <CardTitle className="flex flex-col gap-2 sm:flex-row sm:items-center text-base sm:text-lg">
                                <span className="flex items-center gap-2 min-w-0">
                                  <Package className="h-5 w-5 text-[#DC143C] shrink-0" />
                                  <span className="truncate">Order {order.orderNumber || order.id}</span>
                                </span>
                              </CardTitle>
                              <CardDescription className="flex items-center gap-2 mt-2">
                                <Calendar className="h-4 w-4" />
                                {order.createdAt 
                                  ? (order.createdAt.toDate 
                                    ? new Date(order.createdAt.toDate()).toLocaleDateString("en-IN", {
                                        year: "numeric",
                                        month: "long",
                                        day: "numeric",
                                      })
                                    : new Date(order.createdAt).toLocaleDateString("en-IN", {
                                        year: "numeric",
                                        month: "long",
                                        day: "numeric",
                                      }))
                                  : "Date not available"}
                              </CardDescription>
                            </div>
                            <Badge
                              className={`px-4 py-2 ${
                                order.status === "delivered"
                                  ? "bg-green-100 text-green-800 border-green-200"
                                  : order.status === "processing"
                                  ? "bg-blue-100 text-blue-800 border-blue-200"
                                  : order.status === "shipped"
                                  ? "bg-purple-100 text-purple-800 border-purple-200"
                                  : order.status === "cancelled"
                                  ? "bg-red-100 text-red-800 border-red-200"
                                  : "bg-yellow-100 text-yellow-800 border-yellow-200"
                              }`}
                            >
                              {order.status.charAt(0).toUpperCase() + order.status.slice(1)}
                            </Badge>
                          </div>
                        </CardHeader>
                        <CardContent className="pt-6">
                          <OrderPendingReasonNotice order={order} />
                          <OrderUPIPaymentNotice order={order} />
                          <OrderShipmentDetails order={order} />
                          <div className="grid gap-4 mb-4">
                            {order.items.slice(0, 3).map((item: any, idx: number) => (
                              <div
                                key={idx}
                                className="flex items-center gap-4 p-3 bg-muted/30 rounded-lg"
                              >
                                <img
                                  src={item.image}
                                  alt={item.name}
                                  className="h-12 w-12 object-cover rounded"
                                />
                                <div className="flex-1">
                                  <h5 className="font-medium text-sm line-clamp-1">
                                    {item.name}
                                  </h5>
                                  <p className="text-xs text-muted-foreground">
                                    Qty: {item.quantity} × ₹{item.price}
                                  </p>
                                </div>
                                <div className="text-right">
                                  <p className="font-bold text-[#DC143C]">
                                    ₹{(item.price * item.quantity).toFixed(2)}
                                  </p>
                                </div>
                              </div>
                            ))}
                            {order.items.length > 3 && (
                              <p className="text-sm text-muted-foreground text-center">
                                + {order.items.length - 3} more item(s)
                              </p>
                            )}
                          </div>
                          <Separator className="my-4" />
                          <div className="flex flex-col gap-3 sm:flex-row sm:justify-between sm:items-center">
                            <div>
                              <p className="text-sm text-muted-foreground">Total Amount</p>
                              <p className="text-xl sm:text-2xl font-bold text-[#DC143C]">₹{order.total.toFixed(2)}</p>
                            </div>
                            <Button
                              variant="outline"
                              className="w-full sm:w-auto min-h-[44px]"
                              onClick={() => {
                                // Scroll to orders tab to see full details
                                const ordersTab = document.querySelector('[value="orders"]') as HTMLElement;
                                if (ordersTab) ordersTab.click();
                              }}
                            >
                              View Details
                            </Button>
                          </div>
                        </CardContent>
                      </Card>
                    </motion.div>
                  ))}
                </div>
              )}
            </TabsContent>
          </Tabs>
        </div>
      </section>

      <Footer />
    </div>
  );
};

export default AccountPage;
