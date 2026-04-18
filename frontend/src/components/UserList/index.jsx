import React, { useState, useEffect } from "react";
import {
  Divider,
  List,
  ListItem,
  ListItemButton,
  ListItemText,
  Typography,
  Badge,
  Box
} from "@mui/material";
import { Link } from "react-router-dom";

import "./styles.css";
import fetchModel from "../../lib/fetchModelData";

/**
 * Define UserList, a React component of Project 4.
 */
function UserList() {
  const [users, setUsers] = useState([]);

  useEffect(() => {
    fetchModel("/user/list")
      .then(data => setUsers(data))
      .catch(err => console.error("Error fetching user list:", err));
  }, []);

  return (
    <div>
      <Typography variant="h6" sx={{ padding: 2 }}>
        User List
      </Typography>
      <Divider />
      <List component="nav">
        {users.map((item) => (
          <React.Fragment key={item._id}>
            <ListItem disablePadding>
              <ListItemButton component={Link} to={`/users/${item._id}`}>
                <ListItemText primary={`${item.first_name} ${item.last_name}`} />
              </ListItemButton>
              <Box sx={{ display: 'flex', gap: 2, marginRight: 2 }}>
                <Badge badgeContent={item.photoCount || 0} color="success" />
                <Badge badgeContent={item.commentCount || 0} color="error" />
              </Box>
            </ListItem>
            <Divider />
          </React.Fragment>
        ))}
      </List>
    </div>
  );
}

export default UserList;
