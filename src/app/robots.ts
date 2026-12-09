import type { MetadataRoute } from 'next';

export default function robots(): MetadataRoute.Robots {
  const allowIndex = process.env.STOREFRONT_MODE === 'api';
  return {
    rules: allowIndex
      ? { userAgent: '*', allow: '/', disallow: ['/cart', '/checkout', '/order/', '/api/'] }
      : { userAgent: '*', disallow: '/' },
  };
}
