-- Persist applied cart coupon across cart, checkout, and mobile reloads
ALTER TABLE carts ADD COLUMN coupon_code TEXT;
