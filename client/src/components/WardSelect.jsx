import { useEffect, useState } from 'react';
import {
  FormControl, InputLabel, Select, MenuItem, FormHelperText, CircularProgress, Alert,
} from '@mui/material';
import LocationOnIcon from '@mui/icons-material/LocationOn';
import axiosInstance from '../services/axiosInstance';

export default function WardSelect({ value, onChange, error, allLabel }) {
  const [wards, setWards] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(null);

  useEffect(() => {
    axiosInstance.get('/wards')
      .then((res) => {
        setWards(res.data);
        setLoading(false);
      })
      .catch((err) => {
        setLoadError(err.message);
        setLoading(false);
      });
  }, []);

  if (loading) return <CircularProgress />;
  if (loadError) return <Alert severity="error">Error loading wards: {loadError}</Alert>;

  const selectedWard = wards.find((w) => String(w.WARD_ID) === String(value));

  return (
    <div className="w-full">
      <FormControl fullWidth variant="outlined" error={!!error}>
        <InputLabel id="ward-select-label" shrink={!!value || !!allLabel}>
          Select Your Ward
        </InputLabel>
        <Select
          labelId="ward-select-label"
          value={value ?? ''}
          onChange={(e) => {
            const id = e.target.value;
            const ward = wards.find((w) => String(w.WARD_ID) === String(id));
            onChange(id, ward ? ward.WARD_NAME : '');
          }}
          label="Select Your Ward"
          renderValue={(selected) => {
            const ward = wards.find((w) => String(w.WARD_ID) === String(selected));
            return (
              <span className="flex items-center gap-2 text-gray-900">
                <LocationOnIcon fontSize="small" color="action" />
                <span className="truncate">
                  {ward ? ward.WARD_NAME : (allLabel || 'Select a ward')}
                </span>
              </span>
            );
          }}
        >
          {allLabel && (
            <MenuItem value="">
              <em>{allLabel}</em>
            </MenuItem>
          )}
          {wards.map((w) => (
            <MenuItem key={w.WARD_ID} value={w.WARD_ID}>
              {w.WARD_NAME}
            </MenuItem>
          ))}
        </Select>
        {error && <FormHelperText>{error}</FormHelperText>}
      </FormControl>
    </div>
  );
}