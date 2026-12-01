import VarietiesIndexPage from '@/components/mgh/catalog/VarietiesIndexPage';

/**
 * `/gemstones` is an alias of the varieties index. Its path is not one of the
 * header's absolute routes, so the header already occupies its own space and
 * the shell needs no overlay shelf.
 */
export { metadata } from '../varieties/page';

export default function GemstonesRoute(): React.JSX.Element {
  return <VarietiesIndexPage />;
}
