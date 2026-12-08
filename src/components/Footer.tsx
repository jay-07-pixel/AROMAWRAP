import { Facebook, Instagram, Youtube, Mail, MapPin } from "lucide-react";
import { Button } from "@/components/ui/button";

const SOCIAL_LINKS = [
  {
    name: "Instagram",
    href: "https://www.instagram.com/aromawrap.co",
    icon: Instagram,
  },
  {
    name: "Facebook",
    href: "https://www.facebook.com/share/16X6n7URwRD/",
    icon: Facebook,
  },
  {
    name: "YouTube",
    href: "https://www.youtube.com/@aromawrap_co",
    icon: Youtube,
  },
] as const;

const CONTACT_EMAIL = "contact@sugandhshoppee.com";
const CONTACT_ADDRESS =
  "Shree Sawaram Incense, K-32/1/1, Hingna MIDC, Nagpur - 440016";
const MAPS_URL =
  "https://www.google.com/maps/search/?api=1&query=Shree+Sawaram+Incense+K-32/1/1+Hingna+MIDC+Nagpur+440016";

export const Footer = () => {
  return (
    <footer className="bg-gradient-to-b from-background to-muted mt-8 sm:mt-12 md:mt-20 border-t">
      {/* Main Footer */}
      <div className="bg-muted mt-0">
      <div className="container mx-auto px-3 sm:px-4 py-8 sm:py-10 md:py-12">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 sm:gap-8">
          {/* About Section */}
          <div>
            <h3 className="text-xl sm:text-2xl font-bold text-primary mb-3 sm:mb-4">
              AromaWrap
            </h3>
            <p className="text-xs sm:text-sm text-muted-foreground mb-3 sm:mb-4">
              Your trusted source for 100% natural, eco-friendly incense and puja essentials. Handcrafted with pure cow dung and traditional herbs for authentic spiritual experiences.
            </p>
            <div className="flex gap-2">
              {SOCIAL_LINKS.map(({ name, href, icon: Icon }) => (
                <Button
                  key={name}
                  variant="outline"
                  size="icon"
                  className="rounded-full"
                  asChild
                >
                  <a
                    href={href}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={name}
                  >
                    <Icon className="h-4 w-4" />
                  </a>
                </Button>
              ))}
            </div>
          </div>

          {/* Quick Links */}
          <div>
            <h4 className="font-semibold mb-3 sm:mb-4 text-sm sm:text-base">Quick Links</h4>
            <ul className="space-y-1.5 sm:space-y-2 text-xs sm:text-sm text-muted-foreground">
              <li><a href="#" className="hover:text-primary transition-colors">About Us</a></li>
              <li><a href="#" className="hover:text-primary transition-colors">Our Products</a></li>
              <li><a href="#" className="hover:text-primary transition-colors">Blog</a></li>
              <li><a href="#" className="hover:text-primary transition-colors">Contact Us</a></li>
            </ul>
          </div>

          {/* Customer Service */}
          <div>
            <h4 className="font-semibold mb-3 sm:mb-4 text-sm sm:text-base">Customer Service</h4>
            <ul className="space-y-1.5 sm:space-y-2 text-xs sm:text-sm text-muted-foreground">
              <li><a href="#" className="hover:text-primary transition-colors">Track Order</a></li>
              <li><a href="#" className="hover:text-primary transition-colors">Shipping Policy</a></li>
              <li><a href="#" className="hover:text-primary transition-colors">Return Policy</a></li>
              <li><a href="#" className="hover:text-primary transition-colors">FAQs</a></li>
            </ul>
          </div>

          {/* Contact Info */}
          <div>
            <h4 className="font-semibold mb-3 sm:mb-4 text-sm sm:text-base">Get In Touch</h4>
            <ul className="space-y-2 sm:space-y-3 text-xs sm:text-sm text-muted-foreground">
              <li className="flex items-start gap-2">
                <Mail className="h-4 w-4 mt-0.5 shrink-0" />
                <a
                  href={`mailto:${CONTACT_EMAIL}`}
                  className="hover:text-primary transition-colors break-all"
                >
                  {CONTACT_EMAIL}
                </a>
              </li>
              <li className="flex items-start gap-2">
                <MapPin className="h-4 w-4 mt-0.5 shrink-0" />
                <span>
                  {CONTACT_ADDRESS}
                  <a
                    href={MAPS_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="block mt-1 text-primary hover:underline"
                  >
                    Google Map Direction
                  </a>
                </span>
              </li>
            </ul>
            <div className="mt-4 pt-4 border-t">
              <p className="text-xs text-muted-foreground">
                <strong>Business Hours:</strong><br />
                Mon-Sat: 9:00 AM - 8:00 PM<br />
                Sunday: 10:00 AM - 6:00 PM
              </p>
            </div>
          </div>
        </div>

        <div className="border-t mt-6 sm:mt-8 pt-6 sm:pt-8">
          <div className="flex flex-col md:flex-row justify-between items-center gap-4 text-xs sm:text-sm text-muted-foreground">
            <p>© {new Date().getFullYear()} AromaWrap. All rights reserved. | Made with ❤️ in India</p>
            <div className="flex gap-4">
              <a href="#" className="hover:text-primary transition-colors">Privacy Policy</a>
              <span>•</span>
              <a href="#" className="hover:text-primary transition-colors">Terms of Service</a>
              <span>•</span>
              <a href="#" className="hover:text-primary transition-colors">Sitemap</a>
            </div>
          </div>
        </div>
      </div>
      </div>
    </footer>
  );
};
