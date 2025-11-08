=== Authyo OTP Authentication for WooCommerce ===
Contributors: konceptwise
Tags: woocommerce, otp, two-factor, authentication, security
Requires at least: 5.0
Tested up to: 6.8
Stable tag: 1.0.4
Requires PHP: 7.4
License: GPLv2 or later
License URI: https://www.gnu.org/licenses/gpl-2.0.html

Secure OTP (One-Time Password) authentication for WooCommerce login and registration via Email, SMS, WhatsApp, and Voice.

== Description ==

Authyo OTP Authentication for WooCommerce adds an extra layer of security and convenience by allowing users to log in or complete checkout using their phone number and a one-time password (OTP).

**Features:**
* OTP-based login for users
* OTP validation during checkout
* WooCommerce-compatible
* No need for passwords
* Works with mobile numbers

== Installation ==

1. Upload the plugin files to the `/wp-content/plugins/authyo-otp-authentication-for-woocommerce/` directory, or install it through the WordPress plugin installer.
2. Activate the plugin from the 'Plugins' section in your WordPress admin dashboard.
3. Go to **Settings > Authyo OTP** in your WordPress admin panel.
4. Log in to your account on [https://authyo.io](https://authyo.io) and generate your API credentials.
5. Enter your API credentials in the Authyo plugin settings.
6. Navigate to **Pages > Add New** and insert the provided shortcodes (e.g., `[authyo_login]`, `[authyo_register]`, `[authyo_checkout]`) into the respective pages.
7. Save the pages and place them in your site’s navigation or redirection flow as needed.


== Frequently Asked Questions ==

= Does it work with the latest version of WooCommerce? =  
Yes, this plugin is tested with the latest WooCommerce release.

= Can I use this plugin to replace password login? =  
Yes. You can disable password login by hiding the default login field and relying on OTP only.

== Screenshots ==

1. Login with OTP interface
2. OTP entry during checkout

== Changelog ==

= 1.0.4 =
* Version update and maintenance
* Improved plugin stability
* Enhanced security measures
* Bug fixes and performance improvements

= 1.0.3 =
* Bug fixes and improvements
* Enhanced error handling
* Updated compatibility

= 1.0.0 =
* Initial release

== Upgrade Notice ==

= 1.0.0 =
Initial version of the plugin.


