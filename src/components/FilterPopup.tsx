import React, { useState, useMemo, useEffect } from 'react';
import { X, Search } from 'lucide-react';

interface FilterPopupProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  items: string[];
  selectedItems: string[];
  onApply: (selected: string[]) => void;
}

const FilterPopup: React.FC<FilterPopupProps> = ({
  isOpen,
  onClose,
  title,
  items,
  selectedItems,
  onApply
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [localSelected, setLocalSelected] = useState<string[]>(selectedItems);

  useEffect(() => {
    const sanitized = selectedItems.filter(i => items.includes(i));
    setLocalSelected(sanitized);
  }, [selectedItems, items, isOpen]);

  const filteredItems = useMemo(() => {
    if (!searchTerm) return items;
    return items.filter(item => 
      item.toLowerCase().includes(searchTerm.toLowerCase())
    );
  }, [items, searchTerm]);

  const handleItemToggle = (item: string) => {
    setLocalSelected(prev => 
      prev.includes(item) 
        ? prev.filter(i => i !== item)
        : [...prev, item]
    );
  };

  const handleSelectAll = () => {
    setLocalSelected(filteredItems);
  };

  const handleDeselectAll = () => {
    setLocalSelected([]);
  };

  const handleApply = () => {
    onApply(localSelected);
    onClose();
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
      <div className="bg-spotify-light rounded-lg p-6 w-full max-w-md max-h-[80vh] flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-xl font-semibold text-spotify-white">{title}</h2>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-spotify-white transition-colors"
          >
            <X size={20} />
          </button>
        </div>

        {/* Search */}
        <div className="relative mb-4">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400" size={16} />
          <input
            type="text"
            placeholder="Search..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-10 pr-4 py-2 bg-spotify-dark border border-gray-600 rounded-lg text-spotify-white placeholder-gray-400 focus:outline-none focus:border-spotify-green"
          />
        </div>

        {/* Select/Deselect All buttons */}
        <div className="flex gap-2 mb-4">
          <button
            onClick={handleSelectAll}
            className="px-3 py-1 text-sm bg-spotify-green hover:bg-green-600 text-spotify-dark rounded transition-colors"
          >
            Select All
          </button>
          <button
            onClick={handleDeselectAll}
            className="px-3 py-1 text-sm bg-gray-600 hover:bg-gray-700 text-white rounded transition-colors"
          >
            Deselect All
          </button>
        </div>

        {/* Items List */}
        <div className="flex-1 overflow-y-auto mb-4">
          <div className="space-y-2">
            {filteredItems.map((item) => (
              <label
                key={item}
                className="flex items-center p-2 hover:bg-spotify-lighter rounded cursor-pointer"
              >
                <input
                  type="checkbox"
                  checked={localSelected.includes(item)}
                  onChange={() => handleItemToggle(item)}
                  className="mr-3 rounded"
                />
                <span className="text-gray-200 text-sm truncate">{item}</span>
              </label>
            ))}
          </div>
        </div>

        {/* Footer */}
        <div className="flex gap-3 justify-end">
          <button
            onClick={onClose}
            className="px-4 py-2 bg-gray-600 hover:bg-gray-700 text-white rounded-lg transition-colors"
          >
            Cancel
          </button>
          <button
            onClick={handleApply}
            className="px-4 py-2 bg-spotify-green hover:bg-green-600 text-spotify-dark rounded-lg font-semibold transition-colors"
          >
            Apply Filter
          </button>
        </div>
      </div>
    </div>
  );
};

export default FilterPopup;