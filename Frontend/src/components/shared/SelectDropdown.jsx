import React, { useEffect, useRef, useState } from 'react';
import { FiChevronDown, FiChevronUp } from 'react-icons/fi';
import PropTypes from 'prop-types';
import getIcon from '@/utils/getIcon';

const SelectDropdown = ({ options, selectedOption, onSelectOption, className, defaultSelect, listAction }) => {
    const [isOpen, setIsOpen] = useState(false);
    const [searchTerm, setSearchTerm] = useState('');
    const [openUpwards, setOpenUpwards] = useState(false);
    const [localSelectedOption, setLocalSelectedOption] = useState();
    const ref = useRef()

    const dropdownRef = useRef(null);

    useEffect(() => {
        setLocalSelectedOption(selectedOption || undefined);
    }, [selectedOption]);

    useEffect(() => {
        if (selectedOption) return;

        if (defaultSelect) {
            const defaultOption = options?.find(option => option.value?.toLowerCase() === defaultSelect?.toLowerCase());
            if (defaultOption) {
                setLocalSelectedOption(defaultOption)
            }
        }

        const handleClickOutside = (event) => {
            if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
                setIsOpen(false);
            }
        };
        document.addEventListener('click', handleClickOutside);

        return () => {
            document.removeEventListener('click', handleClickOutside);
        };
    }, [defaultSelect, options, selectedOption]);

    useEffect(() => {
        if (!localSelectedOption) return
        const updated = options?.find((option) => option.value === localSelectedOption.value)
        if (updated && updated.label !== localSelectedOption.label) {
            setLocalSelectedOption(updated)
        }
    }, [options, localSelectedOption])

    const toggleDropdown = () => setIsOpen(!isOpen);


const optionSearchText = (option) =>
    `${option?.label ?? ''} ${option?.detail ?? ''}`.toLowerCase()

const filteredOptions = options?.filter(option =>
    optionSearchText(option).includes(searchTerm.toLowerCase())
) || [];

const optionText = (option) => (
    <span className="select-option-text">
        <span className="select-option-title">{option?.label}</span>
        {option?.detail ? <span className="select-option-detail">{option.detail}</span> : null}
    </span>
)

    useEffect(() => {
        if (isOpen) {
            const dropdown = dropdownRef.current;
            const dropdownRect = dropdown.getBoundingClientRect();
            const windowHeight = window.innerHeight;

            if (dropdownRect.bottom + 360 > windowHeight) {
                setOpenUpwards(true);
            } else {
                setOpenUpwards(false);
            }
        }
    }, [isOpen]);

    const handleOptionClick = (option) => {
        onSelectOption(option); // Notify parent of the selected option
        setLocalSelectedOption(option);
        setIsOpen(false); // Close the dropdown
    };

    return (
        <div className={`select-dropdown ${className ? className : ""} ${openUpwards ? 'open-upwards' : ''}`} ref={dropdownRef}>
            <div className={"select-box"} onClick={toggleDropdown}>
                <span className="selected-label">
                    {localSelectedOption?.color ? <span className="status-dot" style={{ backgroundColor: localSelectedOption?.color }}></span> : ""}
                    {localSelectedOption?.icon ? <span className={`lh-1 fs-16 ${localSelectedOption.iconClassName}`}>{getIcon(localSelectedOption?.icon)} </span> : ""}
                    {localSelectedOption?.img ? <img src={localSelectedOption.img} className="avatar-image avatar-sm" /> : ""}
                    {localSelectedOption ? optionText(localSelectedOption) : null}
                </span>
                <span className="arrow">{isOpen ? <FiChevronUp /> : <FiChevronDown />}</span>
            </div>

            {isOpen && (
                <div className="dropdown-list">
                    <div className='search-input-outer'>
                        <input
                            type="text"
                            className="search-input"
                            placeholder="Search..."
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                        />
                    </div>
                    <ul>
                        {filteredOptions.length > 0 ? (
                            filteredOptions.map((option) => (
                                <li
                                    key={option.value}
                                    onClick={() => handleOptionClick(option)}
                                    className={`${option?.value === localSelectedOption?.value ? 'active' : ''}`}
                                >
                                    {option?.color ? <span className="status-dot" style={{ backgroundColor: option?.color }}></span> : ""}
                                    {option?.icon ? <span className={`lh-1 me-3 fs-16 ${option.iconClassName}`}>{getIcon(option?.icon)}</span> : ""}
                                    {option?.img ? <img src={option.img} className="avatar-image avatar-sm me-2" /> : ""}

                                    {optionText(option)}
                                </li>
                            ))
                        ) : (
                            <li className="no-result">No results found</li>
                        )}
                    </ul>
                    {listAction ? (
                        <button
                            type="button"
                            className="select-list-action"
                            onClick={(event) => {
                                event.stopPropagation()
                                setIsOpen(false)
                                setSearchTerm('')
                                listAction.onSelect()
                            }}
                        >
                            {listAction.label}
                        </button>
                    ) : null}
                </div>
            )}
        </div>
    );
};

export default SelectDropdown;

// SelectDropdown.propTypes = {
//     options: PropTypes.array.isRequired,
//     defaultSelect: PropTypes.number,
//     currentSelect: PropTypes.func
// };

// SelectDropdown.defaultProps = {
//     currentSelect: () => { }
// };