module Flowers.InstallHint exposing (view)

{-| The quiet offer to keep the app on the home screen.

@docs view

-}

import Html exposing (Html, aside, button, div, p, text)
import Html.Attributes exposing (attribute, class, type_)
import Html.Events exposing (onClick)


{-| The browser prompt stays outside Elm. This is only the words and the two actions.
-}
view : { message : String, onAdd : msg, onDismiss : msg } -> Html msg
view config =
    aside [ class "install-hint", attribute "data-testid" "install-hint" ]
        [ p [] [ text config.message ]
        , div [ class "install-actions" ]
            [ button [ type_ "button", class "btn btn-primary", onClick config.onAdd ] [ text "Add" ]
            , button [ type_ "button", class "btn", onClick config.onDismiss ] [ text "No thanks" ]
            ]
        ]
